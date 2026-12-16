// 大屏幕和手机共用的外观选项。顺序不能乱改：服务器只存 index。
export const SKINS = ["#ffe0c7", "#f7c9a2", "#e0a87a", "#b97a52", "#8a5634"];
export const HAIRS = ["#2b2118", "#5a3a22", "#a0662f", "#e8c26a", "#e0604f", "#7b5cd6", "#3a8fd9", "#f08cb5"];
export const STYLES = [
  { zh: "短发", en: "Short" },
  { zh: "丸子头", en: "Bun" },
  { zh: "双马尾", en: "Twin tails" },
  { zh: "长发", en: "Long" },
];
export const SHIRTS = ["#ff8a80", "#ffb74d", "#ffe066", "#7ed99b", "#64c4ed", "#9a8cf0", "#f48fb1", "#f5f5f5"];

export const REACTION_EMOJI = {
  wave: "👋", hand: "🙋", jump: "🦘", dance: "💃",
  heart: "❤️", laugh: "😂", like: "👍", party: "🎉", wow: "😮", think: "🤔",
};

export function randomLook() {
  const r = (n) => Math.floor(Math.random() * n);
  return { skin: r(SKINS.length), hair: r(HAIRS.length), style: r(STYLES.length), shirt: r(SHIRTS.length) };
}

export function getCode() {
  const m = location.pathname.match(/\/[sj]\/([A-Za-z0-9]{6})/);
  return m ? m[1].toUpperCase() : null;
}

// 座位按「从中间往两边」填。col = 在大屏幕上从左边数第几个（大屏幕镜头在课室前面）
export function colOrder(cols) {
  return cols === 8 ? [3, 4, 2, 5, 1, 6, 0, 7] : [2, 3, 1, 4, 0, 5];
}
export function seatLabel(seat, capacity) {
  const cols = capacity > 48 ? 8 : 6;
  const c = colOrder(cols)[seat % cols];
  return { row: Math.floor(seat / cols) + 1, col: cols - c };
}

export function deviceToken() {
  const KEY = "roll-device-token";
  let t = localStorage.getItem(KEY);
  if (!t) {
    if (crypto.randomUUID) t = crypto.randomUUID();
    else t = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(KEY, t);
  }
  return t;
}

// 线条图标（public/icons.svg 里的 symbol）
export function icon(name, cls = "") {
  return `<svg class="ic${cls ? " " + cls : ""}" aria-hidden="true"><use href="/icons.svg#${name}"/></svg>`;
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// 手机端的 2D 小人预览（SVG），颜色跟 3D 小人一致
export function avatarSvg(look, size = 160) {
  const skin = SKINS[look.skin], hair = HAIRS[look.hair], shirt = SHIRTS[look.shirt];
  const s = look.style;
  const back =
    s === 3 ? `<path d="M30 70 Q28 140 45 150 L115 150 Q132 140 130 70 Z" fill="${hair}"/>` :
    s === 2 ? `<circle cx="26" cy="92" r="18" fill="${hair}"/><circle cx="134" cy="92" r="18" fill="${hair}"/><ellipse cx="20" cy="118" rx="10" ry="18" fill="${hair}"/><ellipse cx="140" cy="118" rx="10" ry="18" fill="${hair}"/>` : "";
  const top = s === 1 ? `<circle cx="80" cy="22" r="17" fill="${hair}"/>` : "";
  return `<svg viewBox="0 0 160 170" width="${size}" height="${size * 170 / 160}" aria-hidden="true">
    <ellipse cx="80" cy="166" rx="40" ry="5" fill="rgba(0,0,0,.08)"/>
    ${back}
    <rect x="48" y="118" width="64" height="46" rx="24" fill="${shirt}"/>
    <circle cx="80" cy="76" r="48" fill="${skin}"/>
    ${top}
    <path d="M32 74 Q32 26 80 26 Q128 26 128 74 Q118 52 98 50 Q92 60 70 58 Q50 56 44 50 Q34 60 32 74 Z" fill="${hair}"/>
    <ellipse cx="62" cy="82" rx="5" ry="6.5" fill="#2a2a2a"/><ellipse cx="98" cy="82" rx="5" ry="6.5" fill="#2a2a2a"/>
    <circle cx="64" cy="80" r="1.8" fill="#fff"/><circle cx="100" cy="80" r="1.8" fill="#fff"/>
    <ellipse cx="52" cy="96" rx="8" ry="5" fill="#ff9aa2" opacity=".6"/><ellipse cx="108" cy="96" rx="8" ry="5" fill="#ff9aa2" opacity=".6"/>
    <path d="M73 98 Q80 105 87 98" stroke="#7a3b2e" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`;
}
