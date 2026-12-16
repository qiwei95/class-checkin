# VERIFY — 点名课室

## 00. 更新：公开仓库、README 截图与部署 SOP（2026-12-16）

- 改动：README 重写（截图、上课 SOP、部署 SOP、换品牌说明）；加 `docs/images/` 7 张截图、`LICENSE`（MIT）、`.nvmrc`；品牌图改成通用名字 `public/brand/logo.png`、`crest.png`，3 个 HTML 和 `screen.js` 跟着改；git 历史压成 1 个 commit 后公开。
- 检查：`npm test` 全过；`npm run build:client` 成功；本机 wrangler dev 上 `/brand/logo.png`、`/brand/crest.png`、首页都回 200；截图用 Playwright + 本机 Chrome 拍，大屏幕、聊天、随机抽人、积分榜、手机签到与遥控器画面都逐张看过；截图用的测试课室拍完已删除。
- 部署：Version ID `549a080a-d655-4b7f-8a8f-65b646de5e4b`。线上 checkin.suma.com.my 首页引用新档名，`/brand/logo.png`、`/brand/crest.png`、`/build/screen.js` 都回 200；线上开临时课室 → 签到 → 大屏幕 200 → 用老师 key 删除 → 再查 404。
- 没做：没有真的照部署 SOP 用另一个 Cloudflare 账号从零跑一次；线上画面这次没截图核对（只改了图档名字）。

## 0b. 更新：SUMA logo、学生互动、手机版优化、删除课室（2026-12-06）

- 部署 Version ID `978fdc38-25f4-4abb-b80c-3fb9814177d3`（commit「Review fixes: phone polls hand state…」）。
- 新功能：SUMA College logo（首页、手机页、大屏幕左上）+ 后墙校徽；学生签到后的「遥控器」（挥手 / 举手 / 跳一跳 / 转圈圈 + 6 个表情）；大屏幕「几人举手」、老师放下手；🎲 随机抽人；老师「结束课室并删除资料」。
- 本地检查（wrangler dev + 内置浏览器）：
  - `npm test` 6 项全过（新加：手机按钮、表情、服务器允许的动作三边一致）。
  - API：错 token 404、未知动作 400、太快 429、没 key 删除 403、删除后 GET 404。
  - 大屏幕 1600×900：举手泡泡和举起的手、跳、挥手、表情飘起、随机抽人（名字转动 → 镜头推近 → 欢呼）、名单里的「放下」与「全部放下手」、删除后显示「这堂课已经结束」。
  - 手机页 375×667（iPhone SE）和 390×844：整个签到表不用滑就看得到「走进课室」；遥控器按钮；举手 → 老师放下 → 8 秒内手机同步回「举手」；课室被删后按按钮显示「这堂课已经结束」。
  - 大屏幕页在手机直放（390×844）：资讯卡、QR、工具列不重叠，课室比较小（主要用途仍是横向投影）。
- 独立代码审查（第二次）：3 项中等问题已修：手机举手状态会过时、排队中的小人表情位置错、被移除时手还举着走出去；另外两项小问题也修了。
- 线上检查（checkin.suma.com.my）：logo、校徽、JS 都 200；临时课室签到 → 举手 → 放下 → 删除全通过；大屏幕截图核对举手 / 跳 / 挥手 / 爱心，console 无错误；删除后大屏幕即时显示结束画面。
- 清理：线上测试课室 S666Z6、B5DK4Y、DQCUP5 已用老师 key 删除，三个都回 404。本地 wrangler dev 的测试资料只在本机 `.wrangler/`，没上线。
- 没做：真手机实测（iPhone Safari / Android Chrome）仍未做；emoji 在不同电脑显示的样子依系统字体而定。

## 0. 更新：接短网址（2026-12-06）

- `wrangler.jsonc` 加了自定义域名 `checkin.suma.com.my`（suma.com.my 本来就在 Cloudflare，之前没有这个子域名的 DNS 记录）。部署 Version ID `a0be28f9-27e6-4eab-a799-131ff52de30b`。
- 检查结果：首页、CSS、JS、`/s/<代码>`、`/j/<代码>` 都回 200，HTTPS 证书即时可用；大屏幕显示「实时同步中」，QR 下面的网址是 `checkin.suma.com.my/j/<代码>`；签到后 2.5 秒内计数 +1，小人走进来坐下（截图核对）。
- 有了 routes 之后，`class-checkin.suma-college.workers.dev` 回 404（wrangler 默认关掉 workers.dev）。之前只有测试课室用过旧网址，没有影响。
- 下面第 1–6 节是第一次上线时的记录，那时用的是 workers.dev 网址。

## 1. 验证对象

- GitHub `qiwei95/class-checkin` main 分支，本次最后一个代码 commit「Keep at least 3 rows so small classes frame the door」
- 线上：https://class-checkin.suma-college.workers.dev（Cloudflare Worker `class-checkin`，Version ID `ac567039-1a5c-4404-8634-6046baa24b61`）

## 2. 时间

2026-12-06（MYT）

## 3. 方法与范围

**本地（wrangler dev）**
- `npm test`：5 个单元测试（名字清理、emoji / 代理对不被切坏、造型 index、服务器与前端颜色数量一致、每个座位号唯一）。
- curl 打 API：开课室、签到、同一 token 重签（只改名不加人）、空名字、坏 token、老师 key 对 / 错、CSV（无 key 403）、移除、移除后座位重用、不存在的课室 404。
- 浏览器（Claude 内置浏览器）：
  - 首页开课室 → 跳到大屏幕；
  - 手机尺寸（375×812）签到页：挑发型、颜色 → 提交 → 撒彩纸、显示座位；
  - 大屏幕同时收到：门打开、小人走进来、坐下、冒爱心、计数 +1、左下角提示；
  - 老师移除：坐着的小人站起来走出门；走到一半被移除的小人掉头走出去；
  - 走路途中改名 / 换造型：名牌和造型立刻更新；
  - `?demo=24` 加到 33 人（超过 30 人容量）：自动加一排桌子，镜头重新取景；
  - 名单抽屉（老师看得到 ✕）。
- 独立代码审查（feature-dev code-reviewer）：找出 8 项中等问题 + 4 项次要问题，已修：走路中改名不显示、连线前后漏消息、断线检测、Safari 网络错误文字、贴图没释放、走路中被移除会瞬移、加排时路径没更新、名字清理会破坏 ZWJ emoji / 切坏代理对、过期课室仍接受 WebSocket、网络错误被当成「找不到课室」。

**线上**
- 首页、CSS、JS、favicon、`/s/<代码>`、`/j/<代码>` 都回 200。
- 线上开一间「上线测试（可删）」课室（代码 S666Z6），API 签到、CSV 下载（MYT 时间正确）、无 key CSV 403。
- 线上大屏幕打开后显示「实时同步中」，另一次签到 2.5 秒内出现提示、计数变 2、小人从门口走进来坐下（截图核对）。
- 线上签到页、首页画面正常，console 没有错误。

## 4. 结果

以上项目全部通过。

## 5. 没检查 / 有限制

- **没用真手机扫码**：手机页只在浏览器的手机尺寸模拟里测；iPhone Safari、Android Chrome 实机没测。
- 没测 120 人满座的效能；30–33 人在本机流畅，学校旧电脑跑大班可能会卡。
- 没测投影机 / 电视实际显示；只测了 800×600 和 1600×900 两种画面。
- 线上测试课室 S666Z6 后来已删除（见 0b）。
- 课室代码是唯一门槛，任何拿到代码的人都能签到（设计如此，老师可移除）。

## 6. 证据位置

- 单元测试：`test/lib.test.js`
- 截图：当次对话的浏览器截图（没存进仓库）
- 部署记录：Cloudflare dashboard → Workers → `class-checkin` → Deployments
