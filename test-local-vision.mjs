// Run with Node 24 against an installed, patched WhaleLife instance.
// Uses an isolated media store. No bot, account, or live session is required.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [root, model, ...files] = process.argv.slice(2);
if (!root || !model || !files.length || files.length > 16)
  throw Error('node test-local-vision.mjs <WhaleLife> <model> <image> ...');
const src = name => import(pathToFileURL(resolve(root,'plugins/vision/src',name+'.ts')).href);
const { Vision } = await src('runtime');
const { LocalVision } = await src('local-vision');
const { defaults } = await src('types');
const signal = new AbortController().signal;
const settings = { backend: 'ollama', modelId: 'local', maxTokens: 256 };
const images = await Promise.all(files.map(async f => ({base64: await readFile(f,'base64')})));
const temp = await mkdtemp(join(await realpath(tmpdir()), 'whale-local-vision-'));
const app = new Vision(temp, {...defaults, visualUnderstanding: settings}, signal);
app.localVision = new LocalVision(settings, signal, () => ({
  protocol: 'openai-compatible', type: 'chat', base_url: 'http://127.0.0.1:11434/v1',
  proxy_url: '', model, timeout_seconds: 180,
}));
const sessionId = 'local-vision-test';
const describe = (list, options) => app.describeImages({
  images: list, sessionId, question: '请用一句中文描述图中的主体、颜色和背景。不要猜测。'
}, options);
try {
  await app.start();
  await assert.rejects(describe([{base64: images[0].base64 + '!!!'}]), e => e.code === 'invalid_encoding');
  const controller = new AbortController();
  const timer = setInterval(() => {
    if (app.localVision.status().busy) controller.abort();
  }, 5);
  try {
    await assert.rejects(describe([images[0]], {signal: controller.signal}), e => e.code === 'cancelled');
  } finally { clearInterval(timer); }
  assert.equal(app.store.summary().items, 0);
  const result = await describe(images);
  assert.ok(result.text.trim());
  assert.equal(app.store.summary().items, 0);
  console.log(result.text);
  const style = await app.describeImages({
    images: [images[0]], sessionId, question: '请简短描述主体和周边细节，并判断画面风格，限60字。'
  });
  assert.ok(style.text.trim());
  assert.equal(app.store.summary().items, 0);
  console.log(style.text);
} finally {
  await app.stop();
  await rm(temp, {recursive:true,force:true});
}
