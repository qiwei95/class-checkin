// 中文 / English 两个版本的文字。每个课室有自己的语言（老师开课室时选，大屏幕上可以切换），
// 学生手机跟着课室的语言走。首页用这台电脑上次选的语言。

const STR = {
  // ---- 共用 ----
  appName: ["点名课室", "Class Check-in"],
  netRetry: ["网络不稳，请再按一次", "Network hiccup — please try again"],
  close: ["关闭", "Close"],
  min: ["分钟", "min"],

  // ---- 首页 ----
  "home.title": ["点名课室 · 扫码签到，小人走进课室", "Class Check-in · Scan in and walk into class"],
  "home.desc": ["学生扫 QR code 填名字，大屏幕上就有 3D 小人走进课室坐下。", "Students scan a QR code and type their name — a 3D character walks into the classroom and sits down on the big screen."],
  "home.lead": [
    "学生扫 QR code、填名字，大屏幕上就有一个小人<b>走进课室、找位子坐下</b>。",
    "Students scan the QR code and type their name — a little character <b>walks into the classroom and takes a seat</b> on the big screen.",
  ],
  "home.create": ["开一间新课室", "Open a new classroom"],
  "home.cname": ["课名 / 班级", "Class name"],
  "home.cnamePh": ["例如：AI 实战班 · 第 3 课", "e.g. AI Workshop · Lesson 3"],
  "home.cap": ["大概几个学生？", "About how many students?"],
  "home.capHint": ["决定课室摆几张桌子，超过也会自动加桌子。", "Sets how many desks to show. More are added automatically if needed."],
  "home.clang": ["上课语言", "Class language"],
  "home.clangHint": ["大屏幕和学生手机都用这个语言，之后也可以在大屏幕上切换。", "Used on the big screen and students' phones. You can switch it later on the big screen."],
  "home.createBtn": ["开课室", "Open classroom"],
  "home.creating": ["开课室中…", "Opening…"],
  "home.createTip": ["开好后用电脑接投影或大电视打开，学生扫画面上的 QR code 就行。", "Open it on a computer connected to the projector or TV. Students just scan the QR code on the screen."],
  "home.createFail": ["开不了课室", "Couldn't open the classroom"],
  "home.recent": ["我开过的课室", "My classrooms"],
  "home.student": ["我是学生", "I'm a student"],
  "home.code": ["课室代码", "Class code"],
  "home.codePh": ["6 位课室代码", "6-character class code"],
  "home.go": ["去签到", "Check in"],
  "home.codeTip": ["一般直接扫大屏幕上的 QR code 就行，不用打代码。", "Usually you just scan the QR code on the big screen — no need to type a code."],
  "home.codeErr": ["课室代码是 6 个英文字母或数字，大屏幕 QR code 下面就有 🙂", "The class code is 6 letters or numbers — it's shown under the QR code 🙂"],
  "home.del": ["删除这间课室", "Delete this classroom"],
  "home.delLabel": ["删除 {name}", "Delete {name}"],
  "home.forgetConfirm": [
    "把「{name}」从列表拿掉？\n\n这台电脑没有这间课室的老师权限，所以只会从列表移除。课室会在 30 天后自动删除。",
    "Remove \"{name}\" from this list?\n\nThis computer doesn't have teacher access to it, so it's only removed from the list. The classroom deletes itself after 30 days.",
  ],
  "home.delConfirm": [
    "删除「{name}」？\n\n课室会结束，学生名单一起删掉，不能恢复。\n需要名单的话，请先打开课室按 ⬇️ 下载 CSV。",
    "Delete \"{name}\"?\n\nThe class will end and the student list will be deleted. This can't be undone.\nNeed the list? Open the classroom and download the CSV first.",
  ],
  "home.delFail": ["删除失败，请再试一次", "Couldn't delete — please try again"],
  "lang.switch": ["Switch to English", "切换成中文"],
  "lang.short": ["EN", "中文"],

  // ---- 学生手机 ----
  "join.title": ["签到 · {name}", "Check in · {name}"],
  "join.loading": ["打开课室中…", "Opening the classroom…"],
  "join.loadingRetry": ["网络不稳，重新连线中…", "Network hiccup — reconnecting…"],
  "join.hello": ["欢迎来到", "Welcome to"],
  "join.name": ["你的名字", "Your name"],
  "join.nameSub": ["Your name", ""],
  "join.namePh": ["例如：陈小明 / Aisyah", "e.g. Aisyah / Wei Jie"],
  "join.style": ["发型", "Hairstyle"],
  "join.hair": ["发色", "Hair"],
  "join.skin": ["肤色", "Skin"],
  "join.shirt": ["衣服", "Shirt"],
  "join.hairN": ["发色 {n}", "Hair colour {n}"],
  "join.skinN": ["肤色 {n}", "Skin tone {n}"],
  "join.shirtN": ["衣服颜色 {n}", "Shirt colour {n}"],
  "join.dice": ["随机造型", "Surprise me"],
  "join.submit": ["走进课室", "Walk in"],
  "join.submitting": ["走进去中…", "Walking in…"],
  "join.nameErr": ["请先写你的名字 🙂", "Please type your name first 🙂"],
  "join.fail": ["签到失败，请再试一次", "Check-in failed — please try again"],
  "join.checked": ["✅ 已签到", "✅ Checked in"],
  "join.seat": ["座位：第 <b>{row}</b> 排 · 左数第 <b>{col}</b> 个", "Row <b>{row}</b> · seat <b>{col}</b> from the left"],
  "join.remoteTip": ["按一下，大屏幕上的你就会动 👇", "Tap a button — your character moves on the big screen 👇"],
  "join.wave": ["挥手", "Wave"],
  "join.hand": ["举手", "Raise hand"],
  "join.handDown": ["放下手", "Lower hand"],
  "join.jump": ["跳一跳", "Jump"],
  "join.dance": ["转圈圈", "Spin"],
  "join.heart": ["爱心", "Heart"],
  "join.laugh": ["笑", "Laugh"],
  "join.like": ["赞", "Thumbs up"],
  "join.party": ["庆祝", "Party"],
  "join.wow": ["哇", "Wow"],
  "join.think": ["想一想", "Thinking"],
  "join.handUpMsg": ["你举手了，老师会看到 🙋", "Hand raised — your teacher can see it 🙋"],
  "join.handDownMsg": ["手放下了", "Hand lowered"],
  "join.lookMsg": ["大屏幕上看看你的小人 👀", "Look at the big screen 👀"],
  "join.teacherLowered": ["老师把你的手放下了", "Your teacher lowered your hand"],
  "join.sendFail": ["没送出去，再按一次", "Didn't send — tap again"],
  "join.removed": ["你的名字被老师移除了，可以重新签到。", "Your teacher removed your name. You can check in again."],
  "join.endedTitle": ["这堂课已经结束", "This class has ended"],
  "join.endedText": ["老师已经关掉这个课室了。谢谢你来上课！", "Your teacher has closed this classroom. Thanks for coming!"],
  "join.missingTitle": ["找不到课室", "Classroom not found"],
  "join.missingText": ["QR code 可能过期了，或代码打错。请问问老师。", "The QR code may have expired, or the code is wrong. Please ask your teacher."],
  "join.edit": ["改名字 / 换造型", "Change name / look"],

  // ---- 大屏幕 ----
  "scr.title": ["{name} · 点名课室", "{name} · Class Check-in"],
  "scr.connecting": ["连线中…", "Connecting…"],
  "scr.live": ["实时同步中", "Live"],
  "scr.reconnecting": ["重新连线中…", "Reconnecting…"],
  "scr.arrived": ["已到", "Here"],
  "scr.hands": ["{n} 人举手", "{n} hands up"],
  "scr.hands1": ["1 人举手", "1 hand up"],
  "scr.scan": ["扫码签到", "Scan to join"],
  "scr.scanSub": ["Scan to check in", "扫码签到"],
  "scr.code": ["课室代码", "Class code"],
  "scr.tools": ["工具", "Tools"],
  "scr.pick": ["随机抽一个人（键盘 P）", "Pick someone at random (P)"],
  "scr.pickL": ["随机抽一个人", "Pick someone at random"],
  "scr.timer": ["计时器（键盘 T）", "Timer (T)"],
  "scr.timerL": ["计时器", "Timer"],
  "scr.soundOn": ["开音效", "Turn sound on"],
  "scr.soundOff": ["关音效", "Turn sound off"],
  "scr.qr": ["放大 / 缩小 QR", "Enlarge / shrink QR code"],
  "scr.list": ["签到名单", "Attendance list"],
  "scr.csv": ["下载名单 CSV", "Download list (CSV)"],
  "scr.link": ["复制老师链接", "Copy teacher link"],
  "scr.full": ["全屏", "Full screen"],
  "scr.closeList": ["关闭名单", "Close list"],
  "scr.note": ["点 ✕ 可以把乱填的名字移出课室。", "Click ✕ to remove a joke or wrong name."],
  "scr.allDown": ["🙋 全部放下手", "🙋 Lower all hands"],
  "scr.delete": ["结束课室并删除资料", "End class & delete data"],
  "scr.empty": ["还没有人签到", "No one has checked in yet"],
  "scr.rowMeta": ["第 {row} 排 · 左数第 {col} 个 · {time}", "Row {row} · seat {col} from left · {time}"],
  "scr.down": ["🙋 放下", "🙋 Lower"],
  "scr.downTitle": ["帮他放下手", "Lower their hand"],
  "scr.rm": ["移出课室", "Remove from class"],
  "scr.rmLabel": ["把 {name} 移出课室", "Remove {name} from class"],
  "scr.toastArrive": ["<b>{name}</b> 到了！", "<b>{name}</b> is here!"],
  "scr.toastUpdate": ["<b>{name}</b> 改了资料", "<b>{name}</b> updated their details"],
  "scr.toastLeave": ["<b>{name}</b> 离开了课室", "<b>{name}</b> left the classroom"],
  "scr.noPick": ["还没有人坐好，等一下再抽 🙂", "No one is seated yet — try again in a moment 🙂"],
  "scr.picking": ["🎲 抽签中…", "🎲 Picking…"],
  "scr.picked": ["🎉 抽中了！", "🎉 Picked!"],
  "scr.clickClose": ["点一下关闭", "Click to close"],
  "scr.csvFail": ["下载失败：没有老师权限", "Download failed: no teacher access"],
  "scr.csvName": ["点名-{name}-{date}.csv", "attendance-{name}-{date}.csv"],
  "scr.linkCopied": ["老师链接已复制。用这个链接在别的电脑打开，也能管理名单。不要发给学生哦！", "Teacher link copied. Open it on another computer to manage the list there. Don't share it with students!"],
  "scr.linkPrompt": ["复制这个老师链接（不要发给学生）：", "Copy this teacher link (don't share it with students):"],
  "scr.tryAgain": ["没成功，请再试", "Didn't work — please try again"],
  "scr.rmConfirm": ["把「{name}」移出课室？", "Remove \"{name}\" from the class?"],
  "scr.rmFail": ["移除失败，请再试", "Couldn't remove — please try again"],
  "scr.delConfirm": [
    "结束「{name}」并删除全部名单资料？\n\n删除后不能恢复。需要名单的话，请先按 ⬇️ 下载 CSV。",
    "End \"{name}\" and delete all attendance data?\n\nThis can't be undone. Need the list? Download the CSV (⬇️) first.",
  ],
  "scr.delFail": ["删除失败，请再试", "Couldn't delete — please try again"],
  "scr.ended": ["这堂课已经结束，名单资料已删除。", "This class has ended and its data has been deleted."],
  "scr.expired": ["这个课室已过期（30 天自动清除）。", "This classroom has expired (deleted automatically after 30 days)."],
  "scr.badUrl": ["网址不对，找不到课室代码。", "This link is wrong — there's no class code in it."],
  "scr.netFail": ["网络不稳，连不上课室。3 秒后自动再试…", "Can't reach the classroom. Trying again in 3 seconds…"],
  "scr.notFound": ["找不到这个课室。可能代码打错了，或已过期。", "Classroom not found. The code may be wrong, or it has expired."],
  "scr.noWebgl": ["这台电脑的浏览器不支持 3D（WebGL）。请换 Chrome 或 Edge 再开。", "This browser can't show 3D (WebGL). Please open it in Chrome or Edge."],
  "scr.home": ["回首页开新课室", "Back to home to open a new classroom"],
  "scr.lang": ["切换语言（中文 / English）", "Switch language (中文 / English)"],
  "scr.langFail": ["切换语言失败，请再试", "Couldn't switch language — please try again"],

  // ---- 计时器 ----
  "tm.title": ["计时器", "Timer"],
  "tm.panel": ["设定计时器", "Set timer"],
  "tm.tip": ["学生做活动时，倒数给他们看。时间到会响铃。", "Count down while students work. A bell rings when time's up."],
  "tm.custom": ["自己设定", "Custom"],
  "tm.start": ["开始", "Start"],
  "tm.left": ["剩下时间", "Time left"],
  "tm.paused": ["暂停中", "Paused"],
  "tm.done": ["时间到！", "Time's up!"],
  "tm.dismiss": ["⏰ 点一下关掉", "⏰ Click to dismiss"],
  "tm.pause": ["暂停", "Pause"],
  "tm.resume": ["继续", "Resume"],
  "tm.plus": ["+1 分钟", "+1 min"],
  "tm.plusTitle": ["多加 1 分钟", "Add 1 minute"],
  "tm.stop": ["关掉计时器", "Close timer"],
  "tm.big": ["放大 / 缩小", "Enlarge / shrink"],

  // ---- 聊天 ----
  "chat.title": ["课室聊天", "Class chat"],
  "chat.ph": ["说点什么…", "Say something…"],
  "chat.send": ["发送", "Send"],
  "chat.empty": ["还没有人说话，来说第一句吧 👋", "No messages yet — say hi 👋"],
  "chat.off": ["老师暂时关了聊天", "The teacher has paused the chat"],
  "chat.teacher": ["老师", "Teacher"],
  "chat.me": ["我", "Me"],
  "chat.fail": ["发不出去，请再试", "Couldn't send — please try again"],
  "chat.tip": ["学生在手机上打字，讯息会出现在这里，也会在小人头上冒出来。", "Students type on their phones. Messages show here and pop up above their character."],
  "chat.teacherPh": ["以老师身份说话…", "Message as teacher…"],
  "chat.pause": ["暂停聊天", "Pause chat"],
  "chat.resume": ["开放聊天", "Open chat"],
  "chat.paused": ["聊天已暂停，学生暂时不能发言。", "Chat is paused — students can't send for now."],
  "chat.clear": ["清空聊天", "Clear chat"],
  "chat.clearConfirm": ["清空全部聊天讯息？学生手机上也会一起清掉。", "Clear all chat messages? They'll disappear from students' phones too."],
  "chat.del": ["删除这条讯息", "Delete this message"],
  "chat.fromTeacher": ["🧑‍🏫 老师：{text}", "🧑‍🏫 Teacher: {text}"],
  "scr.chat": ["课室聊天（键盘 C）", "Class chat (key C)"],

  // ---- 摇杆走动 ----
  "walk.title": ["🕹️ 在课室里走一走", "🕹️ Walk around the class"],
  "walk.tip": ["按住圆圈拖，大屏幕上的你就会走", "Hold and drag the circle to walk on the big screen"],
  "walk.stick": ["摇杆：拖动来走路", "Joystick: drag to walk"],
  "walk.home": ["回座位", "Back to seat"],
  "walk.homeMsg": ["🪑 走回座位中…", "🪑 Heading back to your seat…"],
  "walk.offline": ["连线中，请再按一次", "Connecting — please try again"],
  "scr.allHome": ["🪑 全部回座位", "🪑 Everyone back to seats"],

  // ---- 积分 ----
  "pts.board": ["🏆 积分榜", "🏆 Leaderboard"],
  "pts.boardKey": ["积分榜（键盘 L）", "Leaderboard (key L)"],
  "pts.allPlus": ["全班 +1", "Everyone +1"],
  "pts.reset": ["清零", "Reset"],
  "pts.resetConfirm": ["把全班的积分都清零？这个不能复原。", "Reset everyone's points to 0? This can't be undone."],
  "pts.empty": ["还没有人得分", "No points yet"],
  "pts.emptyAdmin": ["点大屏幕上的小人就可以给分", "Click a character on the screen to give points"],
  "pts.plusLabel": ["给 {name} 加 1 分", "Give {name} 1 point"],
  "pts.minusLabel": ["给 {name} 扣 1 分", "Take 1 point from {name}"],
  "pts.mine": ["⭐ <b>{n}</b> 分", "⭐ <b>{n}</b> pts"],
  "pts.rank": ["第 {r} 名", "Rank #{r}"],
  "pts.got": ["你得到 {n} 分！🎉", "You got {n} points! 🎉"],
  "pts.got1": ["你得到 1 分！🎉", "You got 1 point! 🎉"],
  "pts.lost": ["被扣了 {n} 分", "You lost {n} point(s)"],
  "pts.allGot": ["老师给全班 +{n} 分 🎉", "The teacher gave everyone +{n} 🎉"],
  "pts.resetMsg": ["老师把积分清零了", "The teacher reset the points"],
  "scr.chatL": ["课室聊天", "Class chat"],
};

// 服务器回的错误讯息是中文，英文版在这里翻
const SERVER = {
  "请填写课室名字": "Please enter a class name",
  "暂时开不了课室，请再试一次": "Couldn't open a classroom right now — please try again",
  "课室代码不对": "That class code isn't valid",
  "找不到这个课室": "Classroom not found",
  "资料格式不对": "Something went wrong — please try again",
  "没有老师权限": "No teacher access",
  "请写你的名字": "Please type your name",
  "请重新打开签到页": "Please reopen the check-in page",
  "课室已经坐满了": "The classroom is full",
  "找不到这位同学": "Student not found",
  "没有这个动作": "Unknown action",
  "请先签到": "Please check in first",
  "慢一点点～": "Slow down a little~",
  "不支持这个语言": "Unsupported language",
  "请写点东西": "Please type something",
  "老师暂时关了聊天": "The teacher has paused the chat",
  "找不到这条讯息": "Message not found",
  "分数不对": "Invalid points",
};

let lang = "zh";

export const getLang = () => lang;

export function t(key, vars) {
  const e = STR[key];
  let s = e ? e[lang === "en" ? 1 : 0] : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ""));
  return s;
}

export function serverMsg(msg) {
  if (!msg) return msg;
  return lang === "en" ? SERVER[msg] || msg : msg;
}

// 首页 / 还不知道课室语言时：用这台电脑上次选的，没选过就看浏览器语言
export function deviceLang() {
  const saved = localStorage.getItem("roll-lang");
  if (saved === "zh" || saved === "en") return saved;
  return /^zh/i.test(navigator.language || "") ? "zh" : "en";
}

export function rememberLang(l) {
  localStorage.setItem("roll-lang", l === "en" ? "en" : "zh");
}

// 把页面上标了 data-i18n 的地方换成目前语言
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll("[data-i18n-html]")) el.innerHTML = t(el.dataset.i18nHtml);
  for (const el of root.querySelectorAll("[data-i18n-ph]")) el.placeholder = t(el.dataset.i18nPh);
  for (const el of root.querySelectorAll("[data-i18n-label]")) el.setAttribute("aria-label", t(el.dataset.i18nLabel));
  for (const el of root.querySelectorAll("[data-i18n-title]")) el.title = t(el.dataset.i18nTitle);
}

export function setLang(l) {
  lang = l === "en" ? "en" : "zh";
  document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
  applyI18n();
}

export const dateLocale = () => (lang === "en" ? "en-GB" : "zh-CN");

// 测试用：确认两种语言的字都齐
export const _strings = STR;
