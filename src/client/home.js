import { avatarSvg, randomLook, escapeHtml, icon } from "./shared.js";
import { t, setLang, getLang, deviceLang, rememberLang, serverMsg, dateLocale } from "./i18n.js";

const $ = (id) => document.getElementById(id);
const RECENT_KEY = "roll-recent";

$("hero-kids").innerHTML = Array.from({ length: 5 }, (_, i) => `<span style="animation-delay:${i * 0.18}s">${avatarSvg(randomLook(), 64)}</span>`).join("");

function recent() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; }
}

function saveRecent(list) {
  localStorage.setItem(RECENT_KEY, JSON.stringify(list));
}

function forget(code) {
  saveRecent(recent().filter((c) => c.code !== code));
  localStorage.removeItem("roll-admin-" + code);
  renderRecent();
}

function renderRecent() {
  const list = recent();
  $("recent-wrap").hidden = list.length === 0;
  const fmt = new Intl.DateTimeFormat(dateLocale(), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  $("recent").innerHTML = list
    .map(
      (c) =>
        `<li><div class="recent-info"><a href="/s/${encodeURIComponent(c.code)}">${escapeHtml(c.name)}</a><span>${escapeHtml(c.code)} · ${fmt.format(c.at)}</span></div>` +
        `<button type="button" class="recent-del" data-code="${escapeHtml(c.code)}" title="${escapeHtml(t("home.del"))}" aria-label="${escapeHtml(t("home.delLabel", { name: c.name }))}">${icon("trash")}</button></li>`,
    )
    .join("");
}

async function deleteClass(code) {
  const c = recent().find((x) => x.code === code);
  if (!c) return;
  const key = localStorage.getItem("roll-admin-" + code);
  if (!key) {
    if (confirm(t("home.forgetConfirm", { name: c.name }))) forget(code);
    return;
  }
  if (!confirm(t("home.delConfirm", { name: c.name }))) return;
  let r;
  try {
    r = await fetch(`/api/class/${encodeURIComponent(code)}`, { method: "DELETE", headers: { "x-admin-key": key } });
  } catch {
    return alert(t("netRetry"));
  }
  if (r.ok) return forget(code);
  // 课室可能已经过期或被删了：查一下，真的不在就直接从列表拿掉
  const check = await fetch(`/api/class/${encodeURIComponent(code)}`).catch(() => null);
  if (check?.status === 404) return forget(code);
  alert(t("home.delFail"));
}

// 已经结束或过期的课室，自动从列表拿掉
async function pruneRecent() {
  const list = recent();
  const gone = await Promise.all(
    list.map((c) =>
      fetch(`/api/class/${encodeURIComponent(c.code)}`)
        .then((r) => r.status === 404)
        .catch(() => false),
    ),
  );
  list.forEach((c, i) => gone[i] && forget(c.code));
}

$("recent").onclick = (e) => {
  const b = e.target.closest(".recent-del");
  if (b) deleteClass(b.dataset.code);
};

// ---------- 语言 ----------
function applyLang(l) {
  setLang(l);
  document.title = t("home.title");
  document.querySelector('meta[name="description"]')?.setAttribute("content", t("home.desc"));
  for (const r of document.querySelectorAll('input[name="clang"]')) r.checked = r.value === l;
  renderRecent();
  if ($("jerr").textContent) $("jerr").textContent = t("home.codeErr");
  $("err").textContent = "";
}

$("lang-toggle").onclick = () => {
  const next = getLang() === "en" ? "zh" : "en";
  rememberLang(next);
  applyLang(next);
};

// ---------- 开课室 ----------
$("create").onsubmit = async (e) => {
  e.preventDefault();
  const btn = $("create-btn");
  const label = btn.querySelector("span");
  btn.disabled = true;
  label.textContent = t("home.creating");
  $("err").textContent = "";
  const lang = document.querySelector('input[name="clang"]:checked')?.value || getLang();
  try {
    const r = await fetch("/api/class", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: $("cname").value, capacity: Number($("cap").value), lang }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(serverMsg(data.error) || t("home.createFail"));
    localStorage.setItem("roll-admin-" + data.code, data.adminKey);
    const list = [{ code: data.code, name: $("cname").value.trim(), at: Date.now() }, ...recent()].slice(0, 12);
    saveRecent(list);
    location.href = `/s/${data.code}`;
  } catch (err) {
    $("err").textContent = err instanceof TypeError ? t("netRetry") : err.message;
    btn.disabled = false;
    label.textContent = t("home.createBtn");
  }
};

$("jcode").oninput = () => ($("jerr").textContent = "");

$("join").onsubmit = (e) => {
  e.preventDefault();
  const c = $("jcode").value.replace(/\s/g, "").toUpperCase();
  if (/^[A-Z0-9]{6}$/.test(c)) location.href = `/j/${c}`;
  else {
    $("jerr").textContent = t("home.codeErr");
    $("jcode").focus();
  }
};

applyLang(deviceLang());
pruneRecent();
