import { SKINS, HAIRS, STYLES, SHIRTS, REACTION_EMOJI, randomLook, getCode, seatLabel, deviceToken, avatarSvg } from "./shared.js";
import { t, setLang, getLang, deviceLang, serverMsg } from "./i18n.js";
import { renderMessages } from "./chat.js";

const $ = (id) => document.getElementById(id);
const code = getCode();
const DONE_KEY = "roll-done-" + code;
let classInfo = null;
let look = randomLook();
let me = null; // 已签到的自己
let handUp = false;
let coolUntil = 0;

function show(id) {
  for (const s of ["loading", "form", "done", "missing"]) $(s).hidden = s !== id;
  window.scrollTo(0, 0);
}

function drawAvatar() {
  $("avatar").innerHTML = avatarSvg(look, 96);
  for (const [key, el] of [["style", "pick-style"], ["hair", "pick-hair"], ["skin", "pick-skin"], ["shirt", "pick-shirt"]]) {
    [...$(el).children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === look[key])));
  }
}

function bounce(el) {
  el.classList.remove("bounce");
  void el.offsetWidth;
  el.classList.add("bounce");
}

function buildPickers() {
  $("pick-style").innerHTML = STYLES.map((s, i) => `<button type="button" data-i="${i}">${getLang() === "en" ? s.en : s.zh}</button>`).join("");
  const sw = (arr, key) => arr.map((c, i) => `<button type="button" data-i="${i}" style="--c:${c}" aria-label="${t(key, { n: i + 1 })}"></button>`).join("");
  $("pick-hair").innerHTML = sw(HAIRS, "join.hairN");
  $("pick-skin").innerHTML = sw(SKINS, "join.skinN");
  $("pick-shirt").innerHTML = sw(SHIRTS, "join.shirtN");
  for (const [key, el] of [["style", "pick-style"], ["hair", "pick-hair"], ["skin", "pick-skin"], ["shirt", "pick-shirt"]]) {
    $(el).onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      look[key] = Number(b.dataset.i);
      drawAvatar();
      bounce($("avatar"));
    };
  }
  $("dice").onclick = () => {
    look = randomLook();
    drawAvatar();
    bounce($("avatar"));
  };
}

function setHand(up) {
  handUp = up;
  $("btn-hand").classList.toggle("on", up);
  $("hand-label").textContent = t(up ? "join.handDown" : "join.hand");
}

function showDone(student) {
  me = student;
  $("done-avatar").innerHTML = avatarSvg(student.look, 92);
  $("done-name").textContent = student.name;
  renderSeat();
  renderPoints();
  setHand(Boolean(student.hand));
  $("react-msg").textContent = "";
  show("done");
  startChat();
}

// 我的积分 + 排第几（同分同名次）
function renderPoints() {
  if (!me || !classInfo) return;
  const n = me.points || 0;
  const el = $("my-points");
  let html = t("pts.mine", { n });
  if (n > 0) {
    const rank = 1 + classInfo.students.filter((s) => (s.points || 0) > n).length;
    html += ` · ${t("pts.rank", { r: rank })}`;
  }
  el.innerHTML = html;
  el.classList.toggle("neg", n < 0);
}

function onPoints(msg) {
  if (!classInfo) return;
  for (const c of msg.changes || []) {
    const s = classInfo.students.find((x) => x.id === c.id);
    if (s) s.points = c.points;
  }
  const mine = me && (msg.changes || []).find((c) => c.id === me.id);
  if (mine) {
    me.points = mine.points;
    if (msg.reset) $("react-msg").textContent = t("pts.resetMsg");
    else if (msg.delta > 0) {
      $("react-msg").textContent = msg.all ? t("pts.allGot", { n: msg.delta }) : t(msg.delta === 1 ? "pts.got1" : "pts.got", { n: msg.delta });
      const r = $("my-points").getBoundingClientRect();
      floaty(`+${msg.delta} ⭐`, r.left + 40, r.top);
      if (!msg.all) confetti();
      navigator.vibrate?.([40, 60, 40]);
    } else if (msg.delta < 0) $("react-msg").textContent = t("pts.lost", { n: -msg.delta });
    bounce($("my-points"));
  }
  renderPoints();
}

function renderSeat() {
  if (!me) return;
  const { row, col } = seatLabel(me.seat, classInfo.capacity);
  $("seat-line").innerHTML = t("join.seat", { row: Number(row), col: Number(col) });
}

// 跟着课室的语言（老师可以在大屏幕上切换）
let appliedLang = null;
function applyLang(l) {
  if (l === appliedLang) return;
  appliedLang = l;
  setLang(l);
  if (classInfo) document.title = t("join.title", { name: classInfo.name });
  buildPickers();
  drawAvatar();
  setHand(handUp);
  renderSeat();
  renderPoints();
  if (!$("submit").disabled) $("submit-text").textContent = t("join.submit");
  drawChat();
}

function confetti() {
  const box = $("confetti");
  const colors = ["#ff8a80", "#ffd966", "#7ed99b", "#64c4ed", "#9a8cf0", "#f48fb1", "#005baa", "#fbb040"];
  box.innerHTML = Array.from({ length: 60 }, () => {
    const c = colors[Math.floor(Math.random() * colors.length)];
    const left = Math.random() * 100, delay = Math.random() * 0.6, dur = 1.8 + Math.random() * 1.4, rot = Math.random() * 360;
    return `<i style="left:${left}%;background:${c};animation-delay:${delay}s;animation-duration:${dur}s;transform:rotate(${rot}deg)"></i>`;
  }).join("");
  setTimeout(() => (box.innerHTML = ""), 3800);
}

function floaty(emoji, x, y) {
  const el = document.createElement("span");
  el.textContent = emoji;
  el.style.left = x + "px";
  el.style.top = y + "px";
  el.style.setProperty("--dx", (Math.random() * 60 - 30).toFixed(0) + "px");
  $("floaties").append(el);
  setTimeout(() => el.remove(), 1300);
}

async function submit(e) {
  e.preventDefault();
  const name = $("name").value.trim();
  if (!name) {
    $("err").textContent = t("join.nameErr");
    $("name").focus();
    return;
  }
  $("name").blur();
  $("err").textContent = "";
  $("submit").disabled = true;
  $("submit-text").textContent = t("join.submitting");
  try {
    let r;
    try {
      r = await fetch(`/api/class/${code}/checkin`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, look, token: deviceToken() }),
      });
    } catch {
      throw new Error(t("netRetry"));
    }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(serverMsg(data.error) || t("join.fail"));
    localStorage.setItem(DONE_KEY, JSON.stringify(data.student));
    showDone(data.student);
    confetti();
    navigator.vibrate?.(60);
  } catch (err) {
    $("err").textContent = err.message;
  } finally {
    $("submit").disabled = false;
    $("submit-text").textContent = t("join.submit");
  }
}

async function react(kind, btn) {
  const now = Date.now();
  if (now < coolUntil || !me) return;
  coolUntil = now + 1100;
  document.body.classList.add("cooling");
  setTimeout(() => document.body.classList.remove("cooling"), 1100);
  const rect = btn.getBoundingClientRect();
  const emoji = kind === "hand" && handUp ? "👇" : REACTION_EMOJI[kind];
  floaty(emoji, rect.left + rect.width / 2, rect.top);
  bounce(btn);
  navigator.vibrate?.(20);
  const body = { token: deviceToken(), kind };
  if (kind === "hand") body.up = !handUp;
  try {
    const r = await fetch(`/api/class/${code}/react`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await r.json().catch(() => ({}));
    if (r.status === 404) return kickedOut(data.error);
    if (r.status === 429) return;
    if (!r.ok) throw new Error(serverMsg(data.error) || t("join.sendFail"));
    if (typeof data.hand === "boolean") setHand(data.hand);
    $("react-msg").textContent = kind === "hand" ? t(data.hand ? "join.handUpMsg" : "join.handDownMsg") : t("join.lookMsg");
    if (kind !== "hand" && data.hand === false && handUp) {
      setHand(false);
      $("react-msg").textContent = t("join.teacherLowered");
    }
  } catch (err) {
    $("react-msg").textContent = err instanceof TypeError ? t("netRetry") : err.message;
  }
}

function kickedOut(msg) {
  localStorage.removeItem(DONE_KEY);
  me = null;
  stopChat();
  if (msg === "找不到这个课室") return showMissing(true);
  show("form");
  $("err").textContent = t("join.removed");
}

function showMissing(closed) {
  stopChat();
  if (closed) {
    $("missing-title").dataset.i18n = "join.endedTitle";
    $("missing-text").dataset.i18n = "join.endedText";
    $("missing-title").textContent = t("join.endedTitle");
    $("missing-text").textContent = t("join.endedText");
  }
  show("missing");
}

// ---------- 课室聊天：签到后才能看、才能说 ----------
let chatMsgs = [];
let chatOn = true;
let chatWs = null;
let chatRetry = 0;
let chatPing = null;
let chatCoolUntil = 0;
let chatWanted = false;

function drawChat(forceBottom) {
  if (!me) return;
  renderMessages($("chat-list"), chatMsgs, { meId: me.id, forceBottom });
}

function setChatOn(on) {
  chatOn = on;
  $("chat-off").hidden = on;
  $("chat-input").disabled = !on;
  $("chat-send").disabled = !on;
}

function addMsg(m) {
  if (chatMsgs.some((x) => x.id === m.id)) return;
  chatMsgs.push(m);
  if (chatMsgs.length > 100) chatMsgs = chatMsgs.slice(-100);
  drawChat(me && m.from === me.id);
}

async function loadChat(first) {
  const r = await fetch(`/api/class/${code}/chat`).catch(() => null);
  if (!r || !r.ok) return;
  const data = await r.json().catch(() => null);
  if (!data) return;
  chatMsgs = data.messages || [];
  setChatOn(data.on !== false);
  drawChat(first);
}

function chatHandle(msg) {
  if (msg.type === "chat") addMsg(msg.msg);
  else if (msg.type === "chat-del") {
    chatMsgs = chatMsgs.filter((m) => m.id !== msg.id);
    drawChat();
  } else if (msg.type === "chat-clear") {
    chatMsgs = [];
    drawChat();
  } else if (msg.type === "chat-mode") setChatOn(msg.on);
  else if (msg.type === "points") onPoints(msg);
  else if (msg.type === "lang") applyLang(msg.lang);
  else if (msg.type === "hand" && me && msg.id === me.id) {
    if (handUp && !msg.up) $("react-msg").textContent = t("join.teacherLowered");
    setHand(msg.up);
  } else if (msg.type === "leave" && me && msg.id === me.id) kickedOut();
  else if (msg.type === "closed") showMissing(true);
}

function connectChat() {
  if (!chatWanted || (chatWs && chatWs.readyState <= 1)) return;
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const sock = new WebSocket(`${proto}://${location.host}/api/class/${code}/ws`);
  chatWs = sock;
  sock.onopen = () => {
    chatRetry = 0;
    sock.send(JSON.stringify({ t: "hi", token: deviceToken() })); // 告诉服务器这是谁的手机（摇杆要用）
    $("chat-live").classList.remove("off");
    loadChat(); // 补上连线前漏掉的讯息
    clearInterval(chatPing);
    chatPing = setInterval(() => sock.readyState === 1 && sock.send("ping"), 25000);
  };
  sock.onmessage = (e) => {
    if (e.data === "pong") return;
    try { chatHandle(JSON.parse(e.data)); } catch {}
  };
  sock.onclose = () => {
    if (sock !== chatWs) return;
    $("chat-live").classList.add("off");
    clearInterval(chatPing);
    chatWs = null;
    if (!chatWanted || document.visibilityState !== "visible") return; // 锁屏时不重连，回来再连
    chatRetry++;
    setTimeout(connectChat, Math.min(1000 * 2 ** chatRetry, 15000));
  };
}

function startChat() {
  chatWanted = true;
  drawChat(true);
  loadChat(true);
  connectChat();
}

function stopChat() {
  chatWanted = false;
  clearInterval(chatPing);
  const sock = chatWs;
  chatWs = null;
  try { sock?.close(); } catch {}
}

async function sendChat(e) {
  e.preventDefault();
  const input = $("chat-input");
  const text = input.value.trim();
  if (!text || !me || !chatOn) return;
  const now = Date.now();
  if (now < chatCoolUntil) return;
  chatCoolUntil = now + 1500;
  $("chat-err").textContent = "";
  $("chat-send").disabled = true;
  try {
    const r = await fetch(`/api/class/${code}/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: deviceToken(), text }),
    });
    const data = await r.json().catch(() => ({}));
    if (r.status === 404) return kickedOut(data.error);
    if (r.status === 403) setChatOn(false);
    if (!r.ok) throw new Error(serverMsg(data.error) || t("chat.fail"));
    input.value = "";
    addMsg(data.msg);
  } catch (err) {
    $("chat-err").textContent = err instanceof TypeError ? t("netRetry") : err.message;
  } finally {
    $("chat-send").disabled = !chatOn;
  }
}

// ---------- 摇杆：让大屏幕上的自己在课室里走 ----------
let stickVec = { x: 0, y: 0 };
let stickSent = { x: 0, y: 0, at: 0 };
let stickTimer = null;

function wsSend(obj) {
  if (chatWs && chatWs.readyState === 1) chatWs.send(JSON.stringify(obj));
}

function sendStick(force) {
  const now = Date.now();
  const changed = Math.abs(stickVec.x - stickSent.x) > 0.08 || Math.abs(stickVec.y - stickSent.y) > 0.08;
  // 按着不动也每 300 毫秒报一次，大屏幕才知道还在走
  if (!force && !changed && now - stickSent.at < 300) return;
  stickSent = { ...stickVec, at: now };
  wsSend({ t: "mv", x: Math.round(stickVec.x * 100) / 100, y: Math.round(stickVec.y * 100) / 100 });
}

function setupStick() {
  const pad = $("stick"), knob = $("knob");
  let pid = null;
  const moveTo = (e) => {
    const r = pad.getBoundingClientRect();
    const R = r.width / 2;
    let dx = (e.clientX - r.left - R) / (R * 0.7);
    let dy = (e.clientY - r.top - R) / (R * 0.7);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    if (len < 0.15) dx = dy = 0; // 中间一小圈当作不动
    stickVec = { x: dx, y: -dy }; // y：往上推 = 往课室后面走
    knob.style.transform = `translate(${dx * R * 0.7}px, ${dy * R * 0.7}px)`;
    sendStick();
  };
  const end = () => {
    if (pid === null) return;
    pid = null;
    pad.classList.remove("active");
    knob.style.transform = "";
    stickVec = { x: 0, y: 0 };
    clearInterval(stickTimer);
    sendStick(true);
  };
  pad.addEventListener("pointerdown", (e) => {
    if (!me) return;
    if (!chatWs || chatWs.readyState !== 1) {
      $("react-msg").textContent = t("walk.offline");
      connectChat();
      return;
    }
    pid = e.pointerId;
    try { pad.setPointerCapture(pid); } catch {}
    pad.classList.add("active");
    navigator.vibrate?.(10);
    moveTo(e);
    clearInterval(stickTimer);
    stickTimer = setInterval(() => sendStick(), 100);
  });
  pad.addEventListener("pointermove", (e) => e.pointerId === pid && moveTo(e));
  pad.addEventListener("pointerup", end);
  pad.addEventListener("pointercancel", end);
  pad.addEventListener("lostpointercapture", end);
  $("btn-home").onclick = () => {
    if (!me) return;
    if (!chatWs || chatWs.readyState !== 1) {
      $("react-msg").textContent = t("walk.offline");
      return connectChat();
    }
    wsSend({ t: "home" });
    bounce($("btn-home"));
    $("react-msg").textContent = t("walk.homeMsg");
  };
}

// 回到这个页面时（例如锁屏后）重新对一下：还在不在名单里、手有没有被老师放下
async function refresh() {
  if (!me) return;
  const r = await fetch(`/api/class/${code}`).catch(() => null);
  if (!r) return;
  if (r.status === 404) return showMissing(true);
  if (!r.ok) return;
  classInfo = await r.json();
  applyLang(classInfo.lang);
  if (typeof classInfo.chat === "boolean") setChatOn(classInfo.chat);
  if (!chatWs || chatWs.readyState !== 1) loadChat(); // 实时连线断了：至少每 8 秒补一次聊天
  const fresh = classInfo.students.find((s) => s.id === me.id);
  if (!fresh) return kickedOut();
  if (handUp && !fresh.hand) $("react-msg").textContent = t("join.teacherLowered");
  me = fresh;
  setHand(Boolean(fresh.hand));
  renderPoints();
}

async function main() {
  if (!code) return show("missing");
  const r = await fetch(`/api/class/${code}`).catch(() => null);
  if (!r || (!r.ok && r.status !== 404)) {
    $("loading").querySelector("p").textContent = t("join.loadingRetry");
    return setTimeout(main, 2500);
  }
  if (!r.ok) return show("missing");
  classInfo = await r.json();
  $("class-name").textContent = classInfo.name;
  applyLang(classInfo.lang);

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(DONE_KEY)); } catch {}
  const current = saved && classInfo.students.find((s) => s.id === saved.id);
  if (saved && !current) localStorage.removeItem(DONE_KEY);
  if (current) {
    look = { ...current.look };
    $("name").value = current.name;
    drawAvatar();
    showDone(current);
  } else {
    drawAvatar();
    show("form");
  }
  $("form").onsubmit = submit;
  $("edit").onclick = () => {
    look = { ...me.look };
    $("name").value = me.name;
    drawAvatar();
    show("form");
  };
  for (const b of document.querySelectorAll("#done [data-kind]")) b.onclick = () => react(b.dataset.kind, b);
  $("chat-form").onsubmit = sendChat;
  setupStick();
  $("chat-input").oninput = () => ($("chat-err").textContent = "");
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    refresh();
    if (me) connectChat();
  });
  // 老师可能在大屏幕上把手放下、或结束课室：开着页面时每 8 秒对一次
  setInterval(() => document.visibilityState === "visible" && refresh(), 8000);
}

setLang(deviceLang());
main();
