// 纯函数，方便在 Node 里测试
export const LOOK_LIMITS = { skin: 5, hair: 8, style: 4, shirt: 8 };
// 学生在手机上能按的动作（服务器只接受这些）
export const REACTION_KINDS = ["wave", "hand", "jump", "dance", "heart", "laugh", "like", "party", "wow", "think"];

export const LANGS = ["zh", "en"];

// 课室语言：只认 zh / en，其他一律当中文（旧课室没有这个栏位）
export function cleanLang(lang) {
  return LANGS.includes(lang) ? lang : "zh";
}

export function cleanName(raw, max) {
  if (typeof raw !== "string") return "";
  const cleaned = raw
    .normalize("NFC")
    // 去掉控制字符、零宽空格和方向控制符；保留 ZWNJ/ZWJ（emoji 和部分文字要用）
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return Array.from(cleaned).slice(0, max).join("").trim();
}

export function cleanLook(look) {
  const out = {};
  for (const [k, n] of Object.entries(LOOK_LIMITS)) {
    const v = look && Number.isInteger(look[k]) ? look[k] : -1;
    out[k] = v >= 0 && v < n ? v : Math.floor(Math.random() * n);
  }
  return out;
}

// 聊天：一条最多 140 个字，太长的截掉；空白合并成一个
export const MAX_CHAT = 140;
export function cleanChat(raw) {
  return cleanName(raw, MAX_CHAT);
}

// 学生用手机摇杆走动：x 左右、y 前后，都在 -1 ~ 1，取两位小数
export function cleanMove(x, y) {
  const c = (v) => (Number.isFinite(v) ? Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100 : 0);
  let mx = c(x), my = c(y);
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx = Math.round((mx / len) * 100) / 100;
    my = Math.round((my / len) * 100) / 100;
  }
  return { x: mx, y: my };
}

// 积分：老师每次加减 -10 ~ 10 分（不能是 0），总分限制在 -999 ~ 9999
export const POINT_MIN = -999;
export const POINT_MAX = 9999;
export function cleanDelta(d) {
  const n = Number(d);
  if (!Number.isInteger(n) || n === 0 || n < -10 || n > 10) return 0;
  return n;
}
export function addPoints(current, delta) {
  const base = Number.isInteger(current) ? current : 0;
  return Math.max(POINT_MIN, Math.min(POINT_MAX, base + delta));
}
