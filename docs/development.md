[← 回到 README](../README.md)

# 开发与维护

## 本地开发

需要 Node 22。

```bash
npm install
npm run dev        # 先打包前端，再开 wrangler dev（http://localhost:8787）
npm test           # 名字清理、造型、座位号、中英文齐全的单元测试
```

网址：`/` 首页，`/s/<代码>` 大屏幕，`/j/<代码>` 学生签到。API 在 `/api/class/...`。大屏幕网址加 `?debug` 可以在 console 用 `__kids` 看小人状态。

## 代码结构

| 位置 | 是什么 |
|---|---|
| `src/worker.js` | Worker 路由 + `Classroom` Durable Object（一个课室一个，存名单、推 WebSocket） |
| `src/lib.js` | 名字和造型的清理、允许的动作清单（可在 Node 测试） |
| `src/client/i18n.js` | 所有中文 / English 文字 |
| `src/client/chat.js` | 聊天讯息的画法（手机和大屏幕共用） |
| `src/client/timer.js` | 大屏幕计时器 |
| `src/client/screen.js` | 大屏幕：Three.js 课室、小人、走路坐下动画、动作 / 表情 / 举手、随机抽人、名单 |
| `src/client/join.js` | 手机签到页 + 签到后的遥控器 |
| `src/client/home.js` | 首页：开课室、我开过的课室 |
| `src/client/shared.js` | 两边共用的颜色、座位号、SVG 小人 |
| `public/` | HTML、CSS、图示、品牌图；`public/build/` 是 esbuild 产物（不进 git） |
| `docs/images/` | README 用的截图 |

技术：Cloudflare Workers + Durable Objects（SQLite）、WebSocket、Three.js、esbuild，前端是原生 JS，没有用框架。

## 设计规则

- 风格：圆润、软软的「黏土感」卡片，适合轻松的课堂气氛。
- 颜色写在 `public/style.css` 顶部的变量里。文字对比度都在 4.5:1 以上，改颜色时别低于这个数。
- 按钮、关闭、删除这类功能图标统一用 `public/icons.svg`（Lucide 线条图标）；表情符号只用在学生的动作和反应上。
- 手机上能按的东西至少约 40–44px；键盘操作有蓝色外框；系统开了「减少动态效果」时动画会关掉。
- 字体：Nunito（Google Fonts，加载不到时自动用系统字体）。

## 维护

- 原作者的线上版本部署在 https://checkin.suma.com.my ，改完跑 `npm run deploy`。
- 验证记录见 [VERIFY.md](../VERIFY.md)。
- 截图用本机 `wrangler dev` 拍的，名字都是假的示范资料。
