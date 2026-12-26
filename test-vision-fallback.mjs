/*! Copyright (c) 2026 WhaleLife contributors.
 * SPDX-License-Identifier: AGPL-3.0-only
 * Additional terms under AGPLv3 Section 7: see LICENSE-ADDITIONAL.
 */
// Node 24. No credentials, model, network, or live WhaleLife instance needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';

const manifest = JSON.parse(readFileSync(new URL('./manifest.json', import.meta.url), 'utf8'));
const entries = manifest.files.filter(f => f.path.endsWith('/vision-fallback.ts'));
assert.ok(entries.length);
const stub = code => ({ url: 'data:text/javascript,' + encodeURIComponent(code), shortCircuit: true });
for (const file of entries) {
  const url = new URL(file.source, import.meta.url);
  const hooks = registerHooks({
    resolve(specifier, ctx, next) {
      if (ctx.parentURL === url.href) {
        if (specifier === './gpu-lease.ts') return stub('export const limitedHost=false; export function gpuLease(){throw Error()}');
        if (specifier === 'undici') return stub('export class Agent { async destroy(){} } export const fetch=(...args)=>globalThis.__visionTestFetch(...args)');
      }
      return next(specifier, ctx);
    }
  });
  let mod;
  try { mod = await import(url); } finally { hooks.deregister(); }
  const { primaryId, backupId, cloudMs, localMs, withVisionBackup } = mod;
  const cloud = {
    id: primaryId, model: 'Qwen/Qwen3.5-4B', base_url: 'https://api.siliconflow.cn/v1',
    protocol: 'openai-compatible', type: 'chat', api_key: 'test-placeholder', timeout_seconds: 120
  };
  const local = {
    id: backupId, model: 'qwen3.5:4b', base_url: 'http://127.0.0.1:11434/v1',
    protocol: 'openai-compatible', type: 'chat'
  };
  test(file.path, async t => {
    assert.equal(cloudMs, 150000);
    assert.equal(localMs, 65000);
    const calls = [];
    let remote = false;
    globalThis.__visionTestFetch = async (endpoint, options) => {
      const route = endpoint.split('/').at(-1);
      calls.push(route);
      assert.equal(endpoint, 'http://127.0.0.1:11434/api/' + route);
      assert.equal(options.redirect, 'error');
      assert.equal(new Headers(options.headers).has('authorization'), false);
      assert.ok(!options.body.includes(cloud.api_key));
      const req = JSON.parse(options.body);
      assert.equal(req.model, local.model);
      if (route === 'show') return Response.json({capabilities:['vision'], remote_host:remote ? 'https://example.invalid' : null});
      assert.equal(route, 'chat');
      assert.equal(req.keep_alive, '12s');
      assert.deepEqual(req.messages.at(-1).images, ['YQ==']);
      return Response.json({ model:req.model, done:true, done_reason:'stop', message:{role:'assistant',content:'local'} });
    };
    t.after(() => { delete globalThis.__visionTestFetch; });
    function run(mode, primary = cloud, backup = local, signal = new AbortController().signal) {
      calls.length = 0;
      return withVisionBackup(primary, signal, async (c, bounded) => {
        calls.push('cloud');
        if (mode === 'ok') return c.timeout_seconds;
        if (mode === 'timeout') await wait(1000, null, { signal:bounded });
        if (mode === 'disconnect') throw Object.assign(Error(), { cause:{code:'ECONNRESET'} });
        throw Object.assign(Error('HTTP'), {status:mode});
      }, () => { calls.push('lookup'); return backup; },
      () => ({ question:'test', images:['YQ=='], tokens:256 }), r => r.choices[0].message.content,
      mode === 'timeout' ? {cloudMs:25, localMs:1000} : undefined);
    }
    assert.equal(await run('ok'), 150);
    assert.deepEqual(calls, ['cloud']);
    const other = {...cloud, id:'other'};
    assert.equal(await run('ok',other), 120);
    await assert.rejects(run(503,other), {status:503});
    assert.deepEqual(calls, ['cloud']);
    for (const bad of [{model:'other'}, {base_url:'https://example.invalid'}, {proxy_url:'https://example.invalid'}, {api_key:''}]) {
      await assert.rejects(run('ok',{...cloud,...bad}), {code:'cloud_vision_config'});
      assert.deepEqual(calls, []);
    }
    for (const code of [302,400,401,403,404,413,422]) {
      await assert.rejects(run(code), {status:code});
      assert.deepEqual(calls, ['cloud']);
    }
    for (const code of ['timeout','disconnect',408,429,500,502,503,504]) {
      assert.equal(await run(code),'local');
      assert.deepEqual(calls, ['cloud','lookup','show','chat']);
    }
    const stop = new AbortController();
    const pending = run('timeout',cloud,local,stop.signal);
    stop.abort();
    await assert.rejects(pending, {name:'AbortError'});
    assert.deepEqual(calls, ['cloud']);
    await assert.rejects(run(503,cloud,{...local,base_url:'https://example.invalid'}), {code:'vision_backup_failed'});
    assert.deepEqual(calls, ['cloud','lookup']);
    remote = true;
    await assert.rejects(run(429), {code:'vision_backup_failed'});
    assert.deepEqual(calls, ['cloud','lookup','show']);
    assert.equal(await run('ok'),150);
    assert.deepEqual(calls, ['cloud']);
  });
}
