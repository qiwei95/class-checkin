// 大屏幕计时器：老师设几分钟，学生做活动时倒数；时间到会响铃、小人欢呼。
// 状态存在 localStorage，重新整理页面也不会不见。

import { t } from "./i18n.js";

const $ = (id) => document.getElementById(id);
const MAX_MIN = 180;

let key = "";
let state = null; // { total, endAt } 跑着 | { total, left, paused: true } 暂停 | { total, done: true } 时间到
let tickTimer = null;
let lastShown = -1;
let audio = null;
let onTimeUp = () => {};

function save() {
  if (state) localStorage.setItem(key, JSON.stringify(state));
  else localStorage.removeItem(key);
}

function leftMs() {
  if (!state) return 0;
  if (state.done) return 0;
  if (state.paused) return state.left;
  return Math.max(0, state.endAt - Date.now());
}

export function fmt(ms) {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${String(m).padStart(2, "0")}:${ss}`;
}

// ---------- 声音：计时器的铃声跟「音效」开关分开，开始计时那一下就准备好 ----------
function ensureAudio() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
  } catch {}
}

function beep(freq, at, len, vol) {
  if (!audio) return;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = "sine";
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, at + len);
  o.connect(g).connect(audio.destination);
  o.start(at);
  o.stop(at + len + 0.05);
}

function tickSound() {
  if (audio) beep(660, audio.currentTime, 0.12, 0.08);
}

function bell() {
  if (!audio) return;
  const now = audio.currentTime;
  for (let r = 0; r < 3; r++) {
    [1046.5, 1318.5, 1568].forEach((f, i) => beep(f, now + r * 0.9 + i * 0.13, 0.7, 0.2));
  }
}

// ---------- 画面 ----------
function render() {
  const box = $("timer");
  if (!state) {
    box.hidden = true;
    document.body.classList.remove("timer-big");
    return;
  }
  box.hidden = false;
  const ms = leftMs();
  const sec = Math.ceil(ms / 1000);
  box.classList.toggle("done", Boolean(state.done));
  box.classList.toggle("paused", Boolean(state.paused));
  box.classList.toggle("ending", !state.done && sec <= 10);
  $("tm-time").textContent = state.done ? t("tm.done") : fmt(ms);
  $("tm-label").textContent = t(state.done ? "tm.dismiss" : state.paused ? "tm.paused" : "tm.left");
  $("tm-bar").style.transform = `scaleX(${state.done ? 0 : Math.min(1, ms / (state.total * 1000))})`;
  const pause = $("tm-pause");
  pause.hidden = Boolean(state.done);
  pause.classList.toggle("is-paused", Boolean(state.paused));
  pause.setAttribute("aria-label", t(state.paused ? "tm.resume" : "tm.pause"));
  pause.title = t(state.paused ? "tm.resume" : "tm.pause");
  $("tm-plus").hidden = Boolean(state.done);
}

// 切换语言后重画一次
export const refreshTimer = () => render();

function loop() {
  if (!state || state.done || state.paused) return render();
  const sec = Math.ceil(leftMs() / 1000);
  if (sec !== lastShown) {
    if (sec <= 5 && sec > 0 && lastShown > sec) tickSound();
    lastShown = sec;
  }
  if (leftMs() <= 0) {
    state = { total: state.total, done: true };
    save();
    render();
    bell();
    onTimeUp();
    return;
  }
  render();
}

function startTicking() {
  clearInterval(tickTimer);
  tickTimer = setInterval(loop, 200);
  loop();
}

// ---------- 操作 ----------
export function startTimer(minutes) {
  const total = Math.round(Math.min(MAX_MIN, Math.max(0.1, minutes)) * 60);
  ensureAudio();
  state = { total, endAt: Date.now() + total * 1000 };
  lastShown = -1;
  save();
  closePanel();
  startTicking();
}

function togglePause() {
  if (!state || state.done) return;
  ensureAudio();
  if (state.paused) state = { total: state.total, endAt: Date.now() + state.left };
  else state = { total: state.total, left: leftMs(), paused: true };
  save();
  loop();
}

function addMinute() {
  if (!state || state.done) return;
  ensureAudio();
  state.total += 60;
  if (state.paused) state.left += 60000;
  else state.endAt += 60000;
  save();
  loop();
}

function stopTimer() {
  state = null;
  clearInterval(tickTimer);
  save();
  render();
}

function openPanel() {
  $("timer-panel").hidden = false;
  $("btn-timer").setAttribute("aria-expanded", "true");
  $("timer-panel").querySelector("button[data-min]")?.focus();
}

function closePanel() {
  $("timer-panel").hidden = true;
  $("btn-timer").setAttribute("aria-expanded", "false");
}

export function toggleTimerPanel() {
  if ($("timer-panel").hidden) openPanel();
  else closePanel();
}

// Esc：先关设定面板，再关「时间到」
export function timerEscape() {
  if (!$("timer-panel").hidden) {
    closePanel();
    return true;
  }
  if (state?.done) {
    stopTimer();
    return true;
  }
  return false;
}

export function initTimer(code, timeUpHook) {
  key = "roll-timer-" + code;
  onTimeUp = timeUpHook || onTimeUp;
  try {
    state = JSON.parse(localStorage.getItem(key));
  } catch {
    state = null;
  }
  if (state && !(state.total > 0)) state = null;

  $("btn-timer").onclick = toggleTimerPanel;
  $("tp-close").onclick = closePanel;
  $("timer-panel").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-min]");
    if (b) startTimer(Number(b.dataset.min));
  });
  $("tp-form").onsubmit = (e) => {
    e.preventDefault();
    const m = Number($("tp-min").value);
    if (!(m > 0)) {
      $("tp-min").focus();
      return;
    }
    startTimer(m);
  };
  $("tm-pause").onclick = togglePause;
  $("tm-plus").onclick = addMinute;
  $("tm-stop").onclick = stopTimer;
  $("tm-big").onclick = () => document.body.classList.toggle("timer-big");
  $("timer").addEventListener("click", (e) => {
    if (state?.done && !e.target.closest("button")) stopTimer();
  });

  // 重新整理页面后，浏览器要老师先点一下画面才准出声；点任何地方就把铃声准备好
  window.addEventListener("pointerdown", () => state && ensureAudio());

  if (state && !state.done && !state.paused) startTicking();
  else render();
}
