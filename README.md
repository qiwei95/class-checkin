# 点名课室 · Class Check-in

学生扫 QR code，在手机填名字、挑造型，大屏幕上就有一个 3D 小人推门走进课室，找位子坐下。

签到完，学生的手机就变成「小人遥控器」：可以挥手、举手、发表情、在课室里走动、跟老师聊天。老师在大屏幕上点名、抽人、计时、加分。

Students scan a QR code, pick a look, and their own little 3D character walks into the classroom on the big screen. Chinese / English, runs free on Cloudflare Workers.

**线上示范：** https://checkin.suma.com.my

![大屏幕：学生签到后坐在课室里，有人举手、发表情、拿到积分](docs/images/big-screen.jpg)

---

## 目录

- [截图](#截图)
- [功能](#功能)
- [上课 SOP（老师怎么用）](#上课-sop老师怎么用)
- [部署 SOP（自己架一个）](#部署-sop自己架一个)
- [换成你自己的品牌](#换成你自己的品牌)
- [本地开发](#本地开发)
- [代码结构](#代码结构)
- [隐私与限制](#隐私与限制)

---

## 截图

| 学生手机：签到 | 学生手机：遥控器 |
|---|---|
| <img src="docs/images/phone-join.jpg" width="300" alt="手机签到页：填名字、挑发型和颜色"> | <img src="docs/images/phone-remote.jpg" width="300" alt="签到后的遥控器：挥手、举手、表情、摇杆"> |

**课室聊天**：学生手机打字，大屏幕右边实时显示，小人头上也会冒对话泡泡。

![课室聊天](docs/images/chat.jpg)

**随机抽人**：名字转一转，镜头推近被抽中的人，可以直接加分。

![随机抽人](docs/images/random-pick.jpg)

**积分榜**：老师点小人加分，左边显示前 8 名。

![积分榜](docs/images/points.jpg)

**首页**：填课名、人数、上课语言，按一下就开课室。

![首页](docs/images/home.jpg)

---

## 功能

**学生（手机，不用下载 App）**
- 扫 QR → 填名字 → 挑发型、肤色、衣服颜色 → 走进课室
- 👋 挥手、🦘 跳一跳、💃 转圈圈：大屏幕上自己的小人跟着动
- ❤️ 😂 👍 🎉 😮 🤔：小人头上冒表情
- 🙋 举手：小人一直举着手，大屏幕上方显示「几人举手」
- 🕹️ 摇杆：在课室里走来走去，会绕开桌子；20 秒没动自动回座位
- 💬 聊天：讯息出现在大屏幕聊天栏和小人头上
- 看到自己的积分和排名，得分时有彩带

**老师（大屏幕右上角工具列）**

| 工具 | 快捷键 | 做什么 |
|---|---|---|
| 🎲 随机抽人 | `P` | 抽一个人，镜头推近，可以直接 +1 / +3 / +5 |
| ⏱ 计时器 | `T` | 1–20 分钟或自己打，最后 10 秒变红，时间到响铃 |
| 💬 聊天 | `C` | 开关聊天栏；可以删讯息、暂停、清空、以老师身份发言 |
| 🏆 积分榜 | `L` | 前 8 名；全班 +1、清零 |
| 🪑 全部回座位 | `H` | 叫所有走动中的小人回去坐 |
| 📋 名单 | | 移除乱填的人（小人会走出门）、放下举手 |
| ⬇️ 下载 CSV | | Excel 打得开，中文不乱码，含积分 |
| 🔗 老师链接 | | 在另一台电脑打开也能管理（**别发给学生**） |
| EN / 中文 | | 切换上课语言，学生手机 8 秒内跟着换 |
| 🗑 结束课室 | | 马上删掉全部资料 |

其他：
- 同一部手机重复签到不会多一个人，只会更新名字和造型。
- 课室资料 30 天后自动删除。
- 大屏幕网址加 `?demo=20` 会模拟 20 个人走进来（只在那台电脑画面上，不写进名单），适合先试玩。

---

## 上课 SOP（老师怎么用）

**课前（5 分钟）**
1. 电脑打开首页，填课名、大概人数、上课语言，按「开课室」。
2. 电脑接投影或大电视，按右上角 ⛶ 全屏。
3. 按 🔔 开音效（浏览器规定要先按一下才有声音）。
4. 想在别的电脑管理，按 🔗 复制「老师链接」带过去。

**上课**
1. 让学生扫右下角的 QR code（太小就按 🔍 放大）。扫不到的，叫他们手机打开网址、输入 6 位课室代码。
2. 看「已到」数字够了就开始上课。乱填名字的，打开 📋 名单按 ✕ 移除。
3. 要提问就按 `P` 随机抽人，答得好直接加分。
4. 做练习时按 `T` 开计时器。
5. 学生有问题可以举手或在聊天里打字，老师看大屏幕就知道。

**下课**
1. 📋 名单 → ⬇️ 下载 CSV，保存点名记录。
2. 名单最下面按 🗑「结束课室并删除资料」。不删的话，30 天后也会自动删除。

**小提醒**
- 大屏幕那个浏览器分页要留在前台，切到后台时动画会暂停。
- 老师权限存在开课那台电脑的浏览器里。换电脑就用「老师链接」。

---

## 部署 SOP（自己架一个）

部署到 Cloudflare Workers，**免费方案就够用**，不用自己租服务器。大约 15 分钟。

### 你需要

- 一个 [Cloudflare 账号](https://dash.cloudflare.com/sign-up)（免费）
- 电脑装好 [Node.js 22](https://nodejs.org/)（打开终端机输入 `node -v`，看到 `v22.x` 就对了）
- [Git](https://git-scm.com/)（或者在 GitHub 按 **Code → Download ZIP**，下载后解压）

### 步骤

**1. 下载代码**

```bash
git clone https://github.com/qiwei95/class-checkin.git
```

```bash
cd class-checkin
```

**2. 安装**

```bash
npm install
```

**3. 删掉示范用的域名（一定要做）**

打开 `wrangler.jsonc`，删掉这一整行：

```jsonc
"routes": [{ "pattern": "checkin.suma.com.my", "custom_domain": true }],
```

这是原作者的域名，不删的话部署会失败。删了之后会用 Cloudflare 送的免费网址。

**4. 换 logo（可选，但建议）**

把 `public/brand/logo.png` 和 `public/brand/crest.png` 换成你自己的图，详见[换成你自己的品牌](#换成你自己的品牌)。

**5. 先在本机试一下（可选）**

```bash
npm run dev
```

浏览器打开 http://localhost:8787 ，开一间课室，网址后面加 `?demo=10` 看小人走进来。确认没问题后，在终端机按 `Ctrl + C` 停掉。

**6. 登录 Cloudflare**

```bash
npx wrangler login
```

会自动打开浏览器，按「Allow」授权。

**7. 部署**

```bash
npm run deploy
```

第一次部署时，如果 Cloudflare 问你要不要注册 `workers.dev` 子域名，照它的指示取一个名字就好。完成后终端机会显示网址，长这样：

```
https://class-checkin.<你的名字>.workers.dev
```

打开这个网址就能开课室了。🎉

**8. 用自己的域名（可选）**

如果你的域名已经放在 Cloudflare，可以把第 3 步删掉的那行加回来，换成你的域名，例如：

```jsonc
"routes": [{ "pattern": "checkin.你的域名.com", "custom_domain": true }],
```

再跑一次 `npm run deploy`，Cloudflare 会自动加 DNS 和 HTTPS 证书。

### 之后改了代码

改完再跑一次 `npm run deploy` 就会更新。部署后 20 秒内新功能偶尔会报错（旧的课室程序还在跑），等一下再试就好。

### 不会用终端机？

用 [Claude Code](https://claude.com/claude-code) 打开这个文件夹，直接跟它说：

> 帮我把这个项目部署到我的 Cloudflare Workers。先读 README 的「部署 SOP」，照着做；wrangler.jsonc 里的 routes 要删掉，logo 先保留，部署完给我网址。

### 常见问题

| 问题 | 怎么办 |
|---|---|
| 部署时出现 `checkin.suma.com.my` 相关错误 | 第 3 步那行没删干净 |
| `node: command not found` | 还没装 Node.js，或装完没重开终端机 |
| 手机扫了 QR 打不开 | QR 里的网址是大屏幕当下的网址。本机 `localhost` 只有那台电脑能开，要部署上线后学生才扫得到 |
| 大屏幕没有声音 | 先按工具列的 🔔 |

---

## 换成你自己的品牌

| 要换的东西 | 在哪里 |
|---|---|
| 页面上方的横式 logo | `public/brand/logo.png`（建议宽 720px、透明背景，比例差不多 3:1） |
| 课室后墙挂的校徽、手机桌面图示 | `public/brand/crest.png`（建议高 512px、透明背景） |
| logo 的替代文字 | `public/index.html`、`public/join.html`、`public/screen.html` 里的 `alt="SUMA College"` |
| 颜色 | `public/style.css` 顶部的变量 |
| 所有中英文文字 | `src/client/i18n.js`（每一条都有中文和 English，加新文字时两种都要写，测试会检查） |

图片换掉就行，代码不用改。

---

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

## 隐私与限制

- 只收名字和造型。没有登录：知道课室代码的人都能签到，乱填的老师可以移除。
- 每间课室最多 120 人，名字最多 24 字。
- 老师权限靠开课时随机生成的一串钥匙，存在开课那台电脑的浏览器里；换电脑要用「老师链接」。
- 课室资料 30 天后自动删除，老师也可以随时手动删除。
- 3D 课室需要支援 WebGL 的浏览器，近几年的 Chrome、Edge、Safari 都可以。

## 维护

- 原作者的线上版本部署在 https://checkin.suma.com.my ，改完跑 `npm run deploy`。
- 验证记录见 [VERIFY.md](VERIFY.md)。
- 截图用本机 `wrangler dev` 拍的，名字都是假的示范资料。

## License

[MIT](LICENSE)，可以自由使用、修改、商用。SUMA College 的 logo 和校徽不在 MIT 授权范围内，自己部署请换掉。
