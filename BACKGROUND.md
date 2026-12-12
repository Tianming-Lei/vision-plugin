# 对 2026-12-12 两份复核意见的判定

判定人：本会话主 AI（补丁包与 PATCHES.md 的打包者）
判定时间：2026-12-12 12:0x
判定对象：
- `PACKAGE-FINDINGS-2026-12-12.md`（打包缺陷复核，9 条 P1–P9）
- `REVIEW-FOR-ORGANIZER-2026-12-12.md`（画图链路 AI 的核对清单，P0×2 / P1×6 / P2×6）

先说结论：**打包缺陷那 9 条基本全对（4 条属实且已修好、3 条属实但部分未做完、2 条是有效建议）；画图链路的 12 条里 10 条接受、1 条部分接受、1 条（代理策略）建议驳回默认改法。**

---

## 0. 先确认：别的 AI 到底改了什么

实测（不看文档、只看文件）：

| 类别 | 文件 | 情况 |
|---|---|---|
| 代码补丁 | `files/` 里 24 个文件 | **一个字节没动**：与线上逐哈希比对 `same=24 diff=0`；`core/session.ts`、gallery、vision、studio/image 的 mtime 仍是我 09:23–09:56 的版本 |
| 打包产物 | 5 份 `diffs/*.diff`、`verify.ps1`、`PATCHES.md`、zip | 11:35–11:53 重做过 |
| 运行脚本 | `whale-watch.ps1`（11:24）、`stop-whalelife.ps1`（10:47） | 新增 openai-edge-tts(5050) 的监督/停止 |
| 新功能 | `D:\openai-edge-tts`（Flask + edge-tts，端口 5050，两个进程在跑） | 独立于我的补丁，属新增部署 |
| 文档 | `PATCHES.md` 增 §3.18 torch / §4.1 语音 5050 / §7 配置清单；§3.8 括号机制改正 | 见下 |

**结论：我的代码补丁没有被削弱或篡改**；被改的是"打包产物 + 脚本层 + 文档"，以及他们新增的语音服务守护。

---

## 1. 打包缺陷复核（PACKAGE-FINDINGS）——逐条判定

| 条目 | 判定 | 实测依据 |
|---|---|---|
| P1 5 份 diff 全是 `corrupt patch` | **成立，且确实已修好** | 我在包目录跑 `git -c core.autocrlf=false apply --check`：5/5 `exit 0`。原因分析也对：是我用 PowerShell 把 git 输出手工转成 CRLF 造成 `\r` 混入，LF 源文件（qq-main CR=0、core-session CR=0）的上下文行匹配失败 |
| P2 `studio-providers.diff` 基准对不上 | **成立，已修好** | 实测该文件 **CR=667/830**（真 CRLF），旧 diff 基准确实不符；按他们的方法重生成后，把 `originals/` 盖回 `files/` 再应用 5 份 diff，**24/24 哈希全中**（`ok=24 bad=0`） |
| P3 zip 内 PATCHES.md 是旧版 | **成立，已修好** | 现在根/暂存/zip 三份都是 23,600 字节、同一哈希 `FC21457E6C7B1935` |
| P4 §2 写的 `git apply -3` 在安装目录不可用 | **成立，是我的原文错误** | diff 头是 `a/originals/… → b/files/…`，安装目录里没有这些路径，也不是仓库、没有旧 blob。已改成"diff 只作对照，安装只用 apply.ps1" |
| P5 §3.8 把括号机制写成 `balanceTexts` | **成立，已改正** | 代码实际顺序是 `balanceTexts(joinClosingBrackets(segmentText(...)))`（main.js L1221/L1237/L1257）：**`joinClosingBrackets` 才是把右括号收回上一段的主逻辑**，`balanceTexts` 只是兜底合并 |
| P6 verify 覆盖不足 | **成立，已补到 32 项** | 新增 `joinClosingBrackets`、群聊 `strip before voice`，实测 32/32 通过 |
| P7 manifest `builtAt` 过期 | **成立，仍未修** | manifest 里 `builtAt` 还是 10:05，且只覆盖 `files/` 24 个；diffs/PATCHES/verify 不在哈希表里 |
| P8 diff 路径是包内相对 | **成立，处理方式合理** | 保持"只作对照"是正确取舍；要能直接打在安装目录得另生成安装相对路径的 diff，价值不大 |
| P9 锚点重打脚本没进包 | **成立，只补了一半** | `scripts/` 里现在有 `fix-comfy-torch.ps1`，但 **`fix-qq-chat-text.ps1`、`fix-qq-group-chat-text.ps1`、`fix-core-model-http.ps1` 仍然没进包** |

> 他们给的一键还原自检（第 3 节）我照着跑了，输出 `ok=24 bad=0`，**这个方法是对的**，建议以后每次重打包都跑。

---

## 2. 画图链路复核（REVIEW-FOR-ORGANIZER）——逐条判定

| 条目 | 判定 | 依据 / 我的处理意见 |
|---|---|---|
| **P0-1 代理改成"探测后再决定"** | **部分成立，但建议驳回默认改法** | 事实部分：`启动.bat`/`start-hidden.vbs` 确实一律清空代理，插件装源、模型下载、OpenAI 系确实会因此直连失败。**但"探测 36600 就挂代理"正是今天凌晨事故的原始写法**——启动时代理活着 → 变量烙进进程 → 加速器随后退出 → 所有云端模型 11 ms 报 ECONNREFUSED。正确折中：**默认直连（保持现状）+ 另给一个 `启动-走代理.bat` 显式入口 + 文档写清 provider.proxy_url 示例**。所以：接受"补文档/补 opt-in 入口"，**不接受把自动探测设为默认** |
| P0-2 apply.ps1 不检查 torch | **成立** | 实测 apply.ps1 里没有任何 torch 检查；当前 torch=2.14.1+cu126。接受：apply 末尾加检测 + 提示跑 `fix-comfy-torch.ps1` |
| P1-1 工作流→权重对照表 | **成立** | 我逐份抽 `ckpt_name`/`lora_name` 核对：8 份工作流与表格完全吻合（animagine×4 / RealVis×4，LoRA 通用）。接受，补进 §3.7 |
| P1-2 端口表 | **成立** | 9270/8188/36600/5050/8139/11434/7860 确实散落各处。接受，补一张表 |
| P1-3 `free-gpu.ps1` 会打断正在播报的语音 | **成立** | 实测该脚本对 `breeze-server` **无条件 WMI Terminate**，不看 8139 有没有活动连接。接受：改为"8139 有 ESTABLISHED 就只踢 Ollama、不动 Breeze" |
| P1-4 `ensureLocal()` 并发/超时 | **成立** | 实测无单飞 promise，两图并发会各调一次 `startComfy`（内部"已在跑"检查是异步前判，仍有竞态）；失败文案只带 80 字截断。接受：加进程内单飞 + 更明确报错 |
| P1-5 comfyui 每次启动一个日志、无清理 | **成立** | setup.ts 只生成 `comfyui-<stamp>.log`，无滚动/清理。接受：启动时只保留最近 10 个 |
| P1-6 本地 inpaint 能力边界没写进 PATCHES | **成立** | 实测经验：同题同 seed，6 GB/Lightning 8–10 步时好时坏，28 步反而"完全不动"。接受：§3.7 标注"实验性"，精确编辑用云端 Qwen-Image-Edit |
| P2-1 verify 只查字符串 | **合理，优先级低** | 可选做 2–3 条行为检查（如 `shouldFallback` 三标识同存）；不做也能接受 |
| P2-2 脱敏配置文件入包 | **合理但要谨慎** | 建议用脚本脱敏 + `grep -i 'sk-\|token'` 校验，别手抄；可以接受 |
| P2-3 两套文档单一口径 | **接受** | README 顶部已加"权威文档是 PATCHES.md"指引（我上次补的），可再强化 |
| P2-4 重生成 diff 脚本化 | **接受** | 低成本防复发；且正好能防住 P1/P2 那类事故 |
| P2-5 `run-hidden.pyw` 端口写死 8188 | **成立** | 实测 pyw 里 `--port 8188` 硬编码，而 setup.ts 的 baseUrl 可配置。接受：文档注明"改端口要同时改两处"，或给 launcher 传参 |
| P2-6 磁盘/最小权重集合 | **接受** | 实测 IP-Adapter 0.79 GB + CLIP-ViT-H 2.35 GB = 3.14 GB 且实测 162 秒/张不可用；给出最小集 13.3 GB 合理 |

---

## 3. 他们新加的语音守护（PATCHES.md §4.1）——代码审阅

**实现质量：可以接受。** 我读了 `whale-watch.ps1` 的新增部分，模式与原有守护一致：

- `Test-TtsAlive` 用 `/v1/models`（不碰微软网络）探活，能区分"进程死"和"上游不可达"——判断合理；
- 双探 + 进程年龄保护（<30 秒当启动中）→ 与 WhaleLife 那段同构；
- 节流键独立（`state.json` 的 `ttsRestarts` vs `restarts`），语音刷重启不挤占 WhaleLife 配额——**设计正确**；
- 共享同一个 `whale-watch.enabled` 标记：停 WhaleLife = 停语音服务，语义一致；
- `stop-whalelife.ps1` 连带停 5050（WMI Terminate + 父进程链）——正确。

**三个要修的点：**

1. **§4.1 说"WhaleLife 语音模块的 openai 模式指向它"，但当前 voice 插件实际是 `localMode=breeze`、`baseUrl=8139`**。文档读起来像"语音走 5050"，容易误导。应补一句：「当前实际出声走 Breeze(8139)；openai-edge-tts(5050) 已部署、由守护保活，切到 openai 模式才用它」。
2. **日志文案与实际不符**：`Start-Tts` 实际拉起的是 `venv\Scripts\python.exe`，日志却写 `tts launcher invoked: pythonw …`（§4.1 里还专门解释了"不能用 pythonw"）。属文案 bug，建议改日志字符串。
3. **11:14 / 11:21 / 11:24 十分钟内重启了三次**。要么边缘 TTS 服务当时不稳，要么 `/v1/models` 探活 6 秒超时误判。建议观察 `ttsRestarts` 增长；若持续，调大探活超时或加"连续两次探活失败"再动手（现在是隔 5 秒复探一次，已算温和，但 6 秒超时对 Flask 冷启可能偏紧）。

---

## 4. 两份意见里我另外发现的问题（他们没提）

1. **数字漂移**：PACKAGE-FINDINGS 写"zip 66 条目"、REVIEW 写"60 项"，实际现在是 **61 条**；P6 说"29→31 项"，实际已到 32。重打包后这些数字/哈希应重算（P7 同类）。
2. **verify 的 torch 检查是版本号精确匹配**（`2.14.1+cu126`），将来正常升级 torch 会误报 MISS；建议放宽到"主版本 ≥ 2.7 且 cu126/cu128"。这条他们没讨论。
3. **`free-gpu.ps1` 与 `gpu-idle-watch.ps1` 的职责边界**（P1-3）一旦按建议改，要同步改 `PATCHES.md` §4 与 §3.6 的措辞，否则文档又对不上。

---

## 5. 建议的下一步（按性价比排序）

| 优先级 | 事项 | 来源 | 预估 |
|---|---|---|---|
| 1 | `free-gpu.ps1` 只在 8139 无活动连接时才杀 Breeze（P1-3） | REVIEW | 10 分钟 |
| 2 | `apply.ps1` 末尾加 torch 检测与提示（P0-2） | REVIEW | 5 分钟 |
| 3 | §4.1 澄清"当前语音走 Breeze，5050 是备选"+ 修 `pythonw` 日志文案 | 我的审阅 | 5 分钟 |
| 4 | `ensureLocal` 加单飞 + 失败文案（P1-4） | REVIEW | 15 分钟 |
| 5 | ComfyUI 日志保留最近 10 个（P1-5） | REVIEW | 10 分钟 |
| 6 | §3.7 补权重对照表 + 端口表 + inpaint 实验性标注 + 最小权重集（P1-1/2/6、P2-6） | REVIEW | 20 分钟 |
| 7 | `scripts/rebuild-diffs.ps1`（P2-4）+ 刷新 manifest（P7）+ 把 3 个 fix-*.ps1 入包（P9） | PACKAGE-FINDINGS | 20 分钟 |
| 8 | 显式 `启动-走代理.bat`（P0-1 的折中方案）+ 文档写 provider.proxy_url | REVIEW（改造后） | 10 分钟 |
| 9 | verify 行为级检查 2–3 条、torch 检查放宽版本 | P2-1 / 我的审阅 | 可选 |

**明确不做**：把"探测 36600 就挂代理"设为默认启动行为——会把今天凌晨那类故障重新引入。

---

## 6. 判定用的命令（可复现）

```powershell
# 1) 包内文件 vs 线上
$pkg='D:\whalelife\patches\whalelife-patches-2026-12-12'
Get-ChildItem "$pkg\files" -Recurse -File | ForEach-Object {
  $rel=$_.FullName.Substring("$pkg\files".Length+1)
  $live=if($rel -like 'comfy\*'){Join-Path 'D:\ComfyUI' $rel.Substring(6)}else{Join-Path 'D:\whalelife' $rel}
  if((Get-FileHash $_.FullName).Hash -ne (Get-FileHash $live).Hash){"DIFF $rel"}
}
# 2) diff 可应用 + 还原性
Push-Location $pkg; Get-ChildItem diffs -Filter *.diff | ForEach-Object { git -c core.autocrlf=false apply --check $_.FullName; "exit=$LASTEXITCODE" }; Pop-Location
# 3) 补丁在位
powershell -NoProfile -ExecutionPolicy Bypass -File "$pkg\verify.ps1"      # 32/32
# 4) 行尾核对（P1/P2 的根因）
foreach($f in @('D:\whalelife\plugins\studio\lib\providers.ts','D:\whalelife\plugins\qq\main.js')){ $b=[IO.File]::ReadAllBytes($f); "$f CR=" + @($b|?{$_ -eq 13}).Count }
```
