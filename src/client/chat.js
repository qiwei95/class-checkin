// 聊天讯息的画法：学生手机和大屏幕共用
import { avatarSvg, escapeHtml, icon } from "./shared.js";
import { t } from "./i18n.js";

const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });

export function msgHtml(m, { mine = false, admin = false } = {}) {
  const teacher = m.from === "teacher";
  const who = teacher ? t("chat.teacher") : mine ? t("chat.me") : m.name;
  const av = teacher || !m.look ? `<span class="cm-av t" aria-hidden="true">🧑‍🏫</span>` : `<span class="cm-av" aria-hidden="true">${avatarSvg(m.look, 40)}</span>`;
  const del = admin
    ? `<button type="button" class="cm-del" data-id="${escapeHtml(m.id)}" title="${escapeHtml(t("chat.del"))}" aria-label="${escapeHtml(t("chat.del"))}">${icon("x")}</button>`
    : "";
  return (
    `<li class="cm${teacher ? " teacher" : ""}${mine ? " mine" : ""}" data-id="${escapeHtml(m.id)}">${av}` +
    `<div class="cm-body"><div class="cm-meta"><b>${escapeHtml(who)}</b><span>${timeFmt.format(m.at)}</span></div>` +
    `<div class="cm-text">${escapeHtml(m.text)}</div></div>${del}</li>`
  );
}

// 画整串讯息；原本就在最底下才自动卷到最新一条
export function renderMessages(list, msgs, opts = {}) {
  const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
  list.innerHTML = msgs.length
    ? msgs.map((m) => msgHtml(m, { mine: opts.meId && m.from === opts.meId, admin: opts.admin })).join("")
    : `<li class="cm-empty">${escapeHtml(t("chat.empty"))}</li>`;
  if (atBottom || opts.forceBottom) list.scrollTop = list.scrollHeight;
}
