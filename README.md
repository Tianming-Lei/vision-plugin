# 视觉插件与图库引用

## 2026.12.26.5 识图修复

云端出现临时故障时，本机 4B 可以使用剩余等待时间，缓解模型冷启动超时。

## 2026.12.26.4 云端识图与本地接管

**安装只更新代码。** 已有主模型、本地识图和账号设置保持原样。云端模式会把所选图片、视频采样帧及问题发送给硅基流动。若另行启用看屏，截图也会发送。仅处理允许上传的内容，使用前请核对[官方价格](https://www.siliconflow.cn/pricing)。补丁不查询实时价格。

### 配置自动接管

在鲸鱼的模型服务中配置并启用以下两条 OpenAI 兼容连接，类型为 chat 或 custom，不使用代理。下表第一列是需要精确匹配的模型 ID，显示名可自定。密钥只填在云端服务设置中。不要覆盖已有的其他模型。

| 模型 ID | 模型 | 服务地址 |
|---|---|---|
| `model_sf_qwen35vl4b` | `Qwen/Qwen3.5-4B` | https://api.siliconflow.cn/v1 |
| `model_qwen35vl4b` | `qwen3.5:4b` | http://127.0.0.1:11434/v1 |

云端模型参数建议设为 `{"enable_thinking":false,"temperature":0}`。本机先启动 Ollama 并确认已安装支持视觉的 `qwen3.5:4b`。本地服务也可配置为 localhost 的同一端口。其他模型 ID 保留原有调用方式，不触发自动接管。

- 视听理解 0.5.0 在「画面理解方式」选「硅基流动云端描述」，选中云端连接并保存应用。多图描述会按剩余时间分配预算，两端均失败时会标出未识别的图片，保留同批其他结果。

单图云端请求最多等待 150 秒。超时、限流、部分服务端错误或临时断连时才尝试本机一次，本地最多 100 秒，云端与本地合计最多 230 秒，包含显存互斥排队时间。本地请求不携带云端密钥，模型空闲保留 12 秒。取消、鉴权失败或参数错误不会触发接管。多图和上层任务还受各自总时限约束。

在解压目录使用 Node.js 24 运行 `node --test test-vision-fallback.mjs` 可离线验证切换策略，无需账号、外网或本机模型。本次验证使用 WhaleLife 0.1.16。请按下方说明安装，重载相关插件后生效。

## 2026.12.20.7 本地推理内存保护

针对内存不超过 24 GiB 的 Windows 电脑。建议同时更新 vision-plugin、studio-image、edge-tts-voice-monitor、whalelife-monitor 或使用八模块合集。更新后重载视觉、画室和语音插件，并重启显卡闲置守护。无需新计划任务。

- 同一 Windows 会话内，本地 Ollama 的 qwen3.5:2b / 4b 识图、画室回环 ComfyUI 绘图和回环 Breeze 常规语音合成使用同一互斥锁。排队最多 60 秒，等待计入调用超时。独立客户端和其他工作流不受该锁约束。
- 通过系统 PowerShell 检查 Windows 剩余提交额度。4B、2B、语音冷启动分别预留 7168、5120、5632 MiB，检测到已有对应服务进程时预留 2048 MiB。进程检测只是估计。余量不足最多再等 16 秒，仍不足则返回提示。识图模型空闲保留时间缩短到 12 秒，连续调用仍能复用。不会自动重发失败请求。
- 显卡守护在本地推理占用锁或 Ollama 有活动连接时延后卸载。低内存保护可降低并发压力，不能保证消除推理引擎内部的批处理断言。未修改系统分页文件、驱动或 Ollama 程序。

## 2026.12.20.5 本地画风识别

本地 Ollama 的 `qwen3.5:4b` 和 `qwen3.5:2b` 在回答画风问题时会分别观察主体和背景。对 AI 生成的判断仅供参考。局部重绘、混合风格和小字仍可能误判。

推荐在鲸鱼模型设置中添加本机已安装的 `qwen3.5:4b`，在视听理解里选择本地 Ollama 连接和该模型，保存并应用。请确保本机服务已启动。安装包不会改写已有模型、密钥或聊天设置。

## 2026.12.20.4 本机视觉验证

修复取消识图后仍占用临时媒体配额的问题。直接识图省略 MIME 时支持 PNG、JPEG、GIF 和 WebP，显式声明不匹配时仍拒绝。使用本地 Ollama 的 qwen3.5:2b 和 qwen3.5:4b 验证多图描述及图库引用。模型对风格的判断可能有误。

安装补丁并启动本机 Ollama 后，可用以下命令复测。请选择本机已安装的视觉模型和自己的测试图片。脚本使用临时目录，检查损坏编码、取消清理和实际文字描述，不更改鲸鱼配置。

```powershell
node test-local-vision.mjs D:\whalelife qwen3.5:4b sample.jpg sample.png
```

## 2026.12.20.3 功能实测

直接识图入口复用 offerMedia 的图片大小、编码和填充位检查，拒绝尾部损坏的 Base64 数据。验证图库临时引用、会话隔离、图片解码、批量输入与引用释放。本轮 Ollama 测试结果见上方更新。

## 2026.12.20.2 更新与卸载

安装后请保留本目录和鲸鱼 backups 下的安装记录。双击本包的 **卸载补丁.bat**，按编号选择匹配的安装记录，输入大写 YES 确认。自定义目录使用 PowerShell 运行 `.\remove-module.ps1 -Root '鲸鱼目录' -ComfyRoot 'ComfyUI目录'`。先关闭对应程序和守护任务，保留脚本供校验。多个包共享文件时按安装的逆序恢复。恢复前会再次备份，发现未知修改即停止。合集按整次安装还原。没有安装记录时不能自动还原手工覆盖的文件。


配合 [Gallery](https://github.com/iinukami/whalelife-plugin-gallery) 使用。补充可选图库依赖，处理图库引用和视觉引用互认。describeImages 校验空输入和数量上限，一次最多 16 张。安装后重载图库和视觉插件。仓库的 package.json 仅用于标记补丁，不要覆盖插件自身的包元数据。

## 安装与恢复

2026.12.20 社区修改版，源自 [WhaleLife](https://github.com/iinukami/whalelife)。请保留许可与来源说明。对照版本为 core 0.1.16、gallery 0.1.4、vision 0.5.0、QQ 0.26.0、群聊 0.6.10、Studio 0.2.26。其他版本先手工合并。旧版本可在 before-20261220 标签查看。

下载本仓库 main 或 zip 分支内的模块压缩包，完整解压。在目录中打开 Windows PowerShell。先预检，再停止受影响的程序并应用。默认目录为 D:\whalelife 和 D:\ComfyUI。可用 -Root 和 -ComfyRoot 指定目标，启动器内置路径需另行核对。

```powershell
.\apply.ps1 -DryRun
.\apply.ps1
.\verify.ps1
```

manifest.json 列出源文件、安装位置和已知版本哈希。发现未知版本会停止，不要绕过检查。脚本会备份改动文件到鲸鱼根目录下的 backups 并输出路径。需要回滚时先停止相关程序，再运行 .\apply.ps1 -Restore '对应备份目录'。多模块按安装逆序恢复。校验只能检查一致性，不能证明文件来源。安装后重新启动对应进程。

## 对应文件

| 仓库文件 | 安装位置 |
|---|---|
| index.ts | plugins/vision/src/index.ts |
| local-vision.ts | plugins/vision/src/local-vision.ts |
| runtime.ts | plugins/vision/src/runtime.ts |
| types.ts | plugins/vision/src/types.ts |
| understand-tool.ts | plugins/vision/src/understand-tool.ts |
| view-tool.ts | plugins/vision/src/view-tool.ts |
| visual-route.ts | plugins/vision/src/visual-route.ts |
| plugin.yaml | plugins/vision/plugin.yaml |
| gpu-lease.ts | plugins/vision/src/gpu-lease.ts |
| page.ts | plugins/vision/src/page.ts |
| screen-tool.ts | plugins/vision/src/screen-tool.ts |
| vision-fallback.ts | plugins/vision/src/vision-fallback.ts |
