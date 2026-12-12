# WhaleLife 视觉插件补丁（vision 0.5.0）

给 WhaleLife 的视觉插件打三处补丁，让"主模型看图"这条路真正走通：
1. **图库互认** —— 图库 mediaRef（UUID）与视觉插件 vis_ 引用互认，主模型能看清聊天里的图；
2. **describeImages** —— 原始图片字节 → 文字描述（本机视觉模型），供核心降级用；
3. **多模态识图路由** —— 主模型能吃图就直连，不能就交给视觉插件描述，配合 core/session.ts 的能力记忆。

## 文件清单

| 文件 | 作用 |
|---|---|
| `runtime.ts` | `describeImages()`：原始图片 → 文字描述（offerMedia → understand → describeVisual） |
| `index.ts` | 服务暴露 `describeImages` |
| `types.ts` | `VisionService.describeImages` 类型 |
| `visual-route.ts` | `adoptMediaRef()`：图库 mediaRef ↔ 视觉 vis_ 互认 |
| `view-tool.ts` / `understand-tool.ts` | 两个视觉工具先换引用再处理 |

## 怎么装

1. 把这 6 个文件覆盖到 `D:\whalelife\plugins\vision\src\`；
2. 控制台重载 vision 插件（`POST /api/plugin {"id":"vision","action":"reload"}`）；
3. 或在 WhaleLife 里：设置 → 插件 → 重载。

需要同时配合 `core/session.ts`（多模态路由，见另一个仓库 `whalelife-patches-main`）。

验收：用一张出图喂 `describeImages`，应返回 `ok=True engine=local_vision` 和中文描述；图库引用喂给 `media_understand`，应返回 `adopted=vis_…`。

## 背景与判定

- 完整目录见 `PATCHES.md`（本地 `D:\whalelife\patches\`）；
- 踩坑复盘见 `BACKGROUND.md`（WMI 停进程、显存仲裁、编码坑等）。

## 仓库结构

- `main` 分支：直接可用的实现文件（6 个 .ts）
- `zip` 分支：上面的打包压缩件

## License

MIT
