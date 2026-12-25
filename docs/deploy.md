[← 回到 README](../README.md)

# 部署 SOP（自己架一个）

部署到 Cloudflare Workers，**免费方案就够用**，不用自己租服务器。大约 15 分钟。

## 你需要

- 一个 [Cloudflare 账号](https://dash.cloudflare.com/sign-up)（免费）
- 电脑装好 [Node.js 22](https://nodejs.org/)（打开终端机输入 `node -v`，看到 `v22.x` 就对了）
- [Git](https://git-scm.com/)（或者在 GitHub 按 **Code → Download ZIP**，下载后解压）

## 步骤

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

## 之后改了代码

改完再跑一次 `npm run deploy` 就会更新。部署后 20 秒内新功能偶尔会报错（旧的课室程序还在跑），等一下再试就好。

## 不会用终端机？

用 [Claude Code](https://claude.com/claude-code) 打开这个文件夹，直接跟它说：

> 帮我把这个项目部署到我的 Cloudflare Workers。先读 docs/deploy.md，照着做；wrangler.jsonc 里的 routes 要删掉，logo 先保留，部署完给我网址。

## 常见问题

| 问题 | 怎么办 |
|---|---|
| 部署时出现 `checkin.suma.com.my` 相关错误 | 第 3 步那行没删干净 |
| `node: command not found` | 还没装 Node.js，或装完没重开终端机 |
| 手机扫了 QR 打不开 | QR 里的网址是大屏幕当下的网址。本机 `localhost` 只有那台电脑能开，要部署上线后学生才扫得到 |
| 大屏幕没有声音 | 先按工具列的 🔔 |

## 换成你自己的品牌

| 要换的东西 | 在哪里 |
|---|---|
| 页面上方的横式 logo | `public/brand/logo.png`（建议宽 720px、透明背景，比例差不多 3:1） |
| 课室后墙挂的校徽、手机桌面图示 | `public/brand/crest.png`（建议高 512px、透明背景） |
| logo 的替代文字 | `public/index.html`、`public/join.html`、`public/screen.html` 里的 `alt="SUMA College"` |
| 颜色 | `public/style.css` 顶部的变量 |
| 所有中英文文字 | `src/client/i18n.js`（每一条都有中文和 English，加新文字时两种都要写，测试会检查） |

图片换掉就行，代码不用改。
