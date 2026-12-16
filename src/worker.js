import { DurableObject } from "cloudflare:workers";
import { cleanName, cleanLook, REACTION_KINDS, cleanLang, LANGS, cleanChat, cleanMove, cleanDelta, addPoints } from "./lib.js";

// 课室代码：去掉容易看错的 0/O、1/I/L
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_RE = /^[A-Z2-9]{6}$/;
const MAX_STUDENTS = 120;
const MAX_NAME = 24;
const MAX_CLASS_NAME = 40;
const REACTIONS = new Set(REACTION_KINDS);
const REACT_COOLDOWN_MS = 900; // 手机端自己挡 1.1 秒，留一点网络误差
const RETENTION_MS = 30 * 24 * 3600 * 1000; // 30 天后自动删掉整个课室的资料
const CHAT_KEEP = 100; // 聊天室只留最近 100 条
const CHAT_COOLDOWN_MS = 1500; // 同一个学生 1.5 秒内只能发一条

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

function randomString(len, alphabet = CODE_ALPHABET) {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out;
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function reply(res) {
  if (!res.error) return json(res);
  return json({ error: res.error }, res.status || 400);
}

async function readJson(request) {
  try {
    const text = await request.text();
    if (text.length > 4000) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function classStub(env, code) {
  return env.CLASSROOM.get(env.CLASSROOM.idFromName(code));
}

async function serveAsset(env, request, path) {
  const url = new URL(path, request.url);
  return env.ASSETS.fetch(new Request(url, { method: "GET", headers: request.headers }));
}

async function createClass(request, env) {
  const body = await readJson(request);
  const name = cleanName(body?.name, MAX_CLASS_NAME);
  if (!name) return json({ error: "请填写课室名字" }, 400);
  let capacity = Number.parseInt(body?.capacity, 10);
  if (!Number.isFinite(capacity)) capacity = 30;
  capacity = Math.min(Math.max(capacity, 6), MAX_STUDENTS);
  const lang = cleanLang(body?.lang);

  for (let i = 0; i < 6; i++) {
    const code = randomString(6);
    const res = await classStub(env, code).init({ code, name, capacity, lang });
    if (res.ok) return json({ code, adminKey: res.adminKey });
  }
  return json({ error: "暂时开不了课室，请再试一次" }, 503);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    let m;

    if (path === "/api/class" && request.method === "POST") return createClass(request, env);

    if ((m = path.match(/^\/api\/class\/([A-Za-z0-9]{6})(\/[a-z.-]+)?$/))) {
      const code = m[1].toUpperCase();
      if (!CODE_RE.test(code)) return json({ error: "课室代码不对" }, 404);
      const action = m[2] || "";
      const stub = classStub(env, code);
      const adminKey = request.headers.get("x-admin-key") || "";

      if (action === "" && request.method === "GET") {
        const state = await stub.getState();
        return state ? json(state) : json({ error: "找不到这个课室" }, 404);
      }
      if (action === "/ws") {
        if (request.headers.get("upgrade") !== "websocket") return json({ error: "需要 WebSocket" }, 426);
        return stub.fetch(request);
      }
      if (action === "/checkin" && request.method === "POST") {
        const body = await readJson(request);
        if (!body) return json({ error: "资料格式不对" }, 400);
        const res = await stub.checkin({ name: body.name, token: body.token, look: body.look });
        return reply(res);
      }
      if (action === "/admin" && request.method === "GET") {
        const ok = await stub.isAdmin(adminKey);
        return ok ? json({ ok: true }) : json({ error: "没有老师权限" }, 403);
      }
      if (action === "/remove" && request.method === "POST") {
        const body = await readJson(request);
        const res = await stub.remove({ adminKey, id: body?.id });
        return reply(res);
      }
      if (action === "/react" && request.method === "POST") {
        const body = await readJson(request);
        const res = await stub.react({ token: body?.token, kind: body?.kind, up: body?.up });
        return reply(res);
      }
      if (action === "/hand-down" && request.method === "POST") {
        const body = await readJson(request);
        const res = await stub.handDown({ adminKey, id: body?.id });
        return reply(res);
      }
      if (action === "/lang" && request.method === "POST") {
        const body = await readJson(request);
        const res = await stub.setLang({ adminKey, lang: body?.lang });
        return reply(res);
      }
      if (action === "/points" && request.method === "POST") {
        const body = await readJson(request);
        const res = await stub.givePoints({ adminKey, id: body?.id, delta: body?.delta });
        return reply(res);
      }
      if (action === "/points-reset" && request.method === "POST") {
        const res = await stub.resetPoints({ adminKey });
        return reply(res);
      }
      if (action === "/chat" && request.method === "GET") {
        const res = await stub.getChat();
        return res ? json(res) : json({ error: "找不到这个课室" }, 404);
      }
      if (action === "/chat" && request.method === "POST") {
        const body = await readJson(request);
        const res = await stub.chat({ adminKey, token: body?.token, text: body?.text });
        return reply(res);
      }
      if (action === "/chat-del" && request.method === "POST") {
        const body = await readJson(request);
        const res = await stub.chatDelete({ adminKey, id: body?.id });
        return reply(res);
      }
      if (action === "/chat-clear" && request.method === "POST") {
        const res = await stub.chatClear({ adminKey });
        return reply(res);
      }
      if (action === "/chat-mode" && request.method === "POST") {
        const body = await readJson(request);
        const res = await stub.chatMode({ adminKey, on: body?.on });
        return reply(res);
      }
      if (action === "" && request.method === "DELETE") {
        const res = await stub.destroy(adminKey);
        return reply(res);
      }
      if (action === "/export.csv" && request.method === "GET") {
        const csv = await stub.exportCsv(adminKey);
        if (csv === null) return json({ error: "没有老师权限" }, 403);
        return new Response(csv, {
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": `attachment; filename="attendance-${code}.csv"`,
            "cache-control": "no-store",
          },
        });
      }
      return json({ error: "not_found" }, 404);
    }

    if (path.startsWith("/api/")) return json({ error: "not_found" }, 404);
    if (/^\/s\/[A-Za-z0-9]{6}\/?$/.test(path)) return serveAsset(env, request, "/screen");
    if (/^\/j\/[A-Za-z0-9]{6}\/?$/.test(path)) return serveAsset(env, request, "/join");
    return env.ASSETS.fetch(request);
  },
};

export class Classroom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.meta = (await ctx.storage.get("meta")) || null;
      this.students = (await ctx.storage.get("students")) || [];
      this.messages = (await ctx.storage.get("chat")) || [];
    });
  }

  publicStudent(s) {
    return { id: s.id, name: s.name, seat: s.seat, look: s.look, at: s.at, hand: Boolean(s.hand), points: s.points || 0 };
  }

  async init({ code, name, capacity, lang }) {
    if (this.meta) return { ok: false };
    const adminKey = randomToken();
    this.meta = { code, name, capacity, createdAt: Date.now(), adminKey, lang: cleanLang(lang) };
    this.students = [];
    this.messages = [];
    await this.ctx.storage.put({ meta: this.meta, students: this.students });
    await this.ctx.storage.setAlarm(Date.now() + RETENTION_MS);
    return { ok: true, adminKey };
  }

  getState() {
    if (!this.meta) return null;
    const { code, name, capacity, createdAt } = this.meta;
    return {
      code, name, capacity, createdAt,
      lang: cleanLang(this.meta.lang),
      chat: this.chatOn(),
      students: this.students.map((s) => this.publicStudent(s)),
    };
  }

  // ---------- 积分：只有老师能加减；id 为 "all" 时全班一起加 ----------
  async givePoints({ adminKey, id, delta }) {
    if (!this.isAdmin(adminKey)) return { error: "没有老师权限", status: 403 };
    const d = cleanDelta(delta);
    if (!d) return { error: "分数不对" };
    const targets = id === "all" ? this.students : this.students.filter((s) => s.id === id);
    if (!targets.length) return { error: "找不到这位同学", status: 404 };
    const changes = targets.map((s) => {
      s.points = addPoints(s.points, d);
      return { id: s.id, points: s.points };
    });
    await this.ctx.storage.put("students", this.students);
    this.broadcast({ type: "points", delta: d, all: id === "all", changes });
    return { ok: true, changes };
  }

  async resetPoints({ adminKey }) {
    if (!this.isAdmin(adminKey)) return { error: "没有老师权限", status: 403 };
    for (const s of this.students) s.points = 0;
    await this.ctx.storage.put("students", this.students);
    this.broadcast({ type: "points", delta: 0, reset: true, changes: this.students.map((s) => ({ id: s.id, points: 0 })) });
    return { ok: true };
  }

  // ---------- 聊天室 ----------
  chatOn() {
    return this.meta?.chat !== false; // 旧课室没有这个栏位：当作开着
  }

  getChat() {
    if (!this.meta) return null;
    return { on: this.chatOn(), messages: this.messages };
  }

  // 学生用 token 发；老师（有 adminKey）也能发，而且聊天关掉时老师还是能发
  async chat({ adminKey, token, text }) {
    if (!this.meta) return { error: "找不到这个课室", status: 404 };
    const clean = cleanChat(text);
    if (!clean) return { error: "请写点东西" };
    let msg;
    if (this.isAdmin(adminKey)) {
      msg = { id: randomString(8), from: "teacher", name: "", text: clean, at: Date.now() };
    } else {
      const s = typeof token === "string" ? this.students.find((x) => x.token === token) : null;
      if (!s) return { error: "请先签到", status: 404 };
      if (!this.chatOn()) return { error: "老师暂时关了聊天", status: 403 };
      const now = Date.now();
      this.lastChat ??= new Map();
      if (now - (this.lastChat.get(s.id) || 0) < CHAT_COOLDOWN_MS) return { error: "慢一点点～", status: 429 };
      this.lastChat.set(s.id, now);
      msg = { id: randomString(8), from: s.id, name: s.name, look: s.look, text: clean, at: now };
    }
    this.messages.push(msg);
    if (this.messages.length > CHAT_KEEP) this.messages = this.messages.slice(-CHAT_KEEP);
    await this.ctx.storage.put("chat", this.messages);
    this.broadcast({ type: "chat", msg });
    return { ok: true, msg };
  }

  async chatDelete({ adminKey, id }) {
    if (!this.isAdmin(adminKey)) return { error: "没有老师权限", status: 403 };
    const before = this.messages.length;
    this.messages = this.messages.filter((m) => m.id !== id);
    if (this.messages.length === before) return { error: "找不到这条讯息", status: 404 };
    await this.ctx.storage.put("chat", this.messages);
    this.broadcast({ type: "chat-del", id });
    return { ok: true };
  }

  async chatClear({ adminKey }) {
    if (!this.isAdmin(adminKey)) return { error: "没有老师权限", status: 403 };
    this.messages = [];
    await this.ctx.storage.put("chat", this.messages);
    this.broadcast({ type: "chat-clear" });
    return { ok: true };
  }

  async chatMode({ adminKey, on }) {
    if (!this.isAdmin(adminKey)) return { error: "没有老师权限", status: 403 };
    this.meta.chat = Boolean(on);
    await this.ctx.storage.put("meta", this.meta);
    this.broadcast({ type: "chat-mode", on: this.meta.chat });
    return { ok: true, on: this.meta.chat };
  }

  isAdmin(key) {
    return Boolean(this.meta && typeof key === "string" && key.length > 0 && key === this.meta.adminKey);
  }

  async checkin({ name, token, look }) {
    if (!this.meta) return { error: "找不到这个课室", status: 404 };
    const clean = cleanName(name, MAX_NAME);
    if (!clean) return { error: "请写你的名字" };
    if (typeof token !== "string" || token.length < 8 || token.length > 64) return { error: "请重新打开签到页" };

    const existing = this.students.find((s) => s.token === token);
    if (existing) {
      existing.name = clean;
      if (look) existing.look = cleanLook(look);
      await this.ctx.storage.put("students", this.students);
      this.broadcast({ type: "update", student: this.publicStudent(existing) });
      return { student: this.publicStudent(existing), again: true };
    }

    if (this.students.length >= MAX_STUDENTS) return { error: "课室已经坐满了", status: 409 };
    const used = new Set(this.students.map((s) => s.seat));
    let seat = 0;
    while (used.has(seat)) seat++;

    const student = { id: randomString(8), name: clean, token, seat, look: cleanLook(look), at: Date.now() };
    this.students.push(student);
    await this.ctx.storage.put("students", this.students);
    this.broadcast({ type: "arrive", student: this.publicStudent(student) });
    return { student: this.publicStudent(student), again: false };
  }

  async remove({ adminKey, id }) {
    if (!this.isAdmin(adminKey)) return { error: "没有老师权限", status: 403 };
    const before = this.students.length;
    this.students = this.students.filter((s) => s.id !== id);
    if (this.students.length === before) return { error: "找不到这位同学", status: 404 };
    await this.ctx.storage.put("students", this.students);
    this.broadcast({ type: "leave", id });
    return { ok: true };
  }

  // 学生在手机上按按钮，让自己的小人在大屏幕上做动作
  async react({ token, kind, up }) {
    if (!this.meta) return { error: "找不到这个课室", status: 404 };
    if (!REACTIONS.has(kind)) return { error: "没有这个动作" };
    const s = typeof token === "string" ? this.students.find((x) => x.token === token) : null;
    if (!s) return { error: "请先签到", status: 404 };
    const now = Date.now();
    this.lastReact ??= new Map();
    if (now - (this.lastReact.get(s.id) || 0) < REACT_COOLDOWN_MS) return { error: "慢一点点～", status: 429 };
    this.lastReact.set(s.id, now);
    if (kind === "hand") {
      const want = Boolean(up);
      if (Boolean(s.hand) !== want) {
        s.hand = want;
        await this.ctx.storage.put("students", this.students);
      }
      this.broadcast({ type: "hand", id: s.id, up: want });
      return { ok: true, hand: want };
    }
    this.broadcast({ type: "react", id: s.id, kind });
    return { ok: true, hand: Boolean(s.hand) };
  }

  // 老师在大屏幕切换中文 / English：学生手机下次同步时跟着换
  async setLang({ adminKey, lang }) {
    if (!this.isAdmin(adminKey)) return { error: "没有老师权限", status: 403 };
    if (!LANGS.includes(lang)) return { error: "不支持这个语言" };
    this.meta.lang = lang;
    await this.ctx.storage.put("meta", this.meta);
    this.broadcast({ type: "lang", lang });
    return { ok: true, lang };
  }

  async handDown({ adminKey, id }) {
    if (!this.isAdmin(adminKey)) return { error: "没有老师权限", status: 403 };
    const targets = this.students.filter((s) => s.hand && (!id || s.id === id));
    for (const s of targets) {
      s.hand = false;
      this.broadcast({ type: "hand", id: s.id, up: false });
    }
    if (targets.length) await this.ctx.storage.put("students", this.students);
    return { ok: true, count: targets.length };
  }

  // 老师按「删除课室」：资料全部清掉，大屏幕显示已结束
  async destroy(adminKey) {
    if (!this.isAdmin(adminKey)) return { error: "没有老师权限", status: 403 };
    await this.wipe("deleted");
    return { ok: true };
  }

  async wipe(reason) {
    this.broadcast({ type: "closed", reason });
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.close(1000, "class closed"); } catch {}
    }
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.meta = null;
    this.students = [];
    this.messages = [];
  }

  exportCsv(adminKey) {
    if (!this.isAdmin(adminKey)) return null;
    const cols = this.meta.capacity > 48 ? 8 : 6;
    const order = cols === 8 ? [3, 4, 2, 5, 1, 6, 0, 7] : [2, 3, 1, 4, 0, 5];
    const esc = (v) => {
      let s = String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // 防 Excel 公式注入
      return `"${s.replace(/"/g, '""')}"`;
    };
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kuala_Lumpur",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
    });
    const rows = [["No", "Name", "Row (front = 1)", "Seat (from screen left)", "Check-in time (MYT)", "Points"]];
    [...this.students]
      .sort((a, b) => a.at - b.at)
      .forEach((s, i) => rows.push([i + 1, s.name, Math.floor(s.seat / cols) + 1, cols - order[s.seat % cols], fmt.format(s.at), s.points || 0]));
    return "﻿" + rows.map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n";
  }

  async fetch(request) {
    if (!this.meta) return new Response("not found", { status: 404 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  // 手机的实时连线：先说自己是谁（hi），之后摇杆的走动只转给大屏幕
  webSocketMessage(ws, message) {
    if (message === "ping") return ws.send("pong");
    if (typeof message !== "string" || message.length > 200) return;
    let m;
    try { m = JSON.parse(message); } catch { return; }
    if (m?.t === "hi") {
      const s = typeof m.token === "string" ? this.students.find((x) => x.token === m.token) : null;
      ws.serializeAttachment(s ? { sid: s.id } : null);
      return;
    }
    const sid = ws.deserializeAttachment()?.sid;
    if (!sid || !this.students.some((x) => x.id === sid)) return;
    if (m?.t === "mv") {
      const now = Date.now();
      this.lastMove ??= new Map();
      const { x, y } = cleanMove(m.x, m.y);
      // 一秒最多 15 次；停下（0,0）一定要送到
      if ((x || y) && now - (this.lastMove.get(sid) || 0) < 60) return;
      this.lastMove.set(sid, now);
      this.toScreens({ type: "mv", id: sid, x, y });
    } else if (m?.t === "home") {
      this.toScreens({ type: "home", id: sid });
    }
  }

  // 只送给大屏幕（手机的连线都有 sid）
  toScreens(msg) {
    const data = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.deserializeAttachment()?.sid) continue;
      try { ws.send(data); } catch {}
    }
  }

  webSocketClose(ws, code) {
    try { ws.close(code === 1005 ? 1000 : code, "bye"); } catch {}
  }

  broadcast(msg) {
    const data = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(data); } catch {}
    }
  }

  async alarm() {
    await this.wipe("expired");
  }
}
