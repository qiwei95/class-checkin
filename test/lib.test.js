import test from "node:test";
import assert from "node:assert/strict";
import { cleanName, cleanLook, LOOK_LIMITS } from "../src/lib.js";
import { seatLabel, colOrder, SKINS, HAIRS, STYLES, SHIRTS } from "../src/client/shared.js";

test("cleanName trims, collapses spaces, strips control and bidi characters", () => {
  assert.equal(cleanName("  陈   小明 \n", 24), "陈 小明");
  assert.equal(cleanName("a\u0000b‮c​", 24), "abc");
  assert.equal(cleanName("x".repeat(40), 24).length, 24);
  assert.equal(cleanName(123, 24), "");
  assert.equal(cleanName("   ", 24), "");
});

test("cleanLook keeps valid indexes and replaces bad ones", () => {
  assert.deepEqual(cleanLook({ skin: 1, hair: 2, style: 3, shirt: 4 }), { skin: 1, hair: 2, style: 3, shirt: 4 });
  const l = cleanLook({ skin: 99, hair: -1, style: "2", shirt: 1.5 });
  for (const [k, n] of Object.entries(LOOK_LIMITS)) assert.ok(Number.isInteger(l[k]) && l[k] >= 0 && l[k] < n, k);
});

test("server look limits match the client palettes", () => {
  assert.equal(LOOK_LIMITS.skin, SKINS.length);
  assert.equal(LOOK_LIMITS.hair, HAIRS.length);
  assert.equal(LOOK_LIMITS.style, STYLES.length);
  assert.equal(LOOK_LIMITS.shirt, SHIRTS.length);
});

test("seatLabel gives unique row/col for every seat", () => {
  for (const cap of [30, 60]) {
    const cols = cap > 48 ? 8 : 6;
    assert.equal(new Set(colOrder(cols)).size, cols);
    const seen = new Set();
    for (let s = 0; s < cap; s++) {
      const { row, col } = seatLabel(s, cap);
      assert.ok(col >= 1 && col <= cols);
      seen.add(`${row}-${col}`);
    }
    assert.equal(seen.size, cap);
  }
  // 第一个人坐第一排中间
  assert.deepEqual(seatLabel(0, 30), { row: 1, col: 4 });
});

test("cleanName keeps ZWJ emoji and never splits surrogate pairs", () => {
  const family = "👨‍👩‍👧";
  assert.equal(cleanName(`Ali ${family}`, 24), `Ali ${family}`);
  const cut = cleanName("😀".repeat(30), 24);
  assert.equal(Array.from(cut).length, 24);
  assert.ok(!cut.includes("�"));
  assert.ok(!/[\ud800-\udbff]$/.test(cut));
});

test("every phone reaction button maps to an emoji and is accepted by the server", async () => {
  const { REACTION_KINDS } = await import("../src/lib.js");
  const { REACTION_EMOJI } = await import("../src/client/shared.js");
  assert.deepEqual(Object.keys(REACTION_EMOJI).sort(), [...REACTION_KINDS].sort());
  const fs = await import("node:fs");
  const html = fs.readFileSync(new URL("../public/join.html", import.meta.url), "utf8");
  const kinds = [...html.matchAll(/data-kind="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(kinds.sort(), [...REACTION_KINDS].sort());
});

test("timer display rounds up and shows hours when needed", async () => {
  const { fmt } = await import("../src/client/timer.js");
  assert.equal(fmt(300000), "05:00");
  assert.equal(fmt(59001), "01:00");
  assert.equal(fmt(1), "00:01");
  assert.equal(fmt(0), "00:00");
  assert.equal(fmt(3723000), "1:02:03");
});

test("every text has Chinese and English, with the same placeholders", async () => {
  const { _strings } = await import("../src/client/i18n.js");
  const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join(",");
  for (const [key, pair] of Object.entries(_strings)) {
    assert.equal(pair.length, 2, key);
    assert.ok(typeof pair[0] === "string" && pair[0].length > 0, key + " zh");
    assert.equal(typeof pair[1], "string", key + " en");
    assert.equal(ph(pair[0]), ph(pair[1]), key + " placeholders");
  }
});

test("every data-i18n key used in the pages exists", async () => {
  const { readFileSync } = await import("node:fs");
  const { _strings } = await import("../src/client/i18n.js");
  for (const page of ["index", "join", "screen"]) {
    const html = readFileSync(new URL(`../public/${page}.html`, import.meta.url), "utf8");
    for (const m of html.matchAll(/data-i18n(?:-html|-ph|-label|-title)?="([^"]+)"/g)) {
      assert.ok(_strings[m[1]], `${page}.html uses missing key ${m[1]}`);
    }
  }
});

test("class language falls back to Chinese", async () => {
  const { cleanLang } = await import("../src/lib.js");
  assert.equal(cleanLang("en"), "en");
  assert.equal(cleanLang("zh"), "zh");
  assert.equal(cleanLang(undefined), "zh");
  assert.equal(cleanLang("fr"), "zh");
});

test("cleanChat keeps text, trims spaces and caps at 140 characters", async () => {
  const { cleanChat, MAX_CHAT } = await import("../src/lib.js");
  assert.equal(MAX_CHAT, 140);
  assert.equal(cleanChat("  老师 我  不懂 🙋\n "), "老师 我 不懂 🙋");
  assert.equal(Array.from(cleanChat("哈".repeat(300))).length, 140);
  assert.equal(cleanChat("   "), "");
  assert.equal(cleanChat(null), "");
});

test("cleanMove clamps the joystick to a unit circle and rounds", async () => {
  const { cleanMove } = await import("../src/lib.js");
  assert.deepEqual(cleanMove(0.333, -0.5), { x: 0.33, y: -0.5 });
  assert.deepEqual(cleanMove(5, 0), { x: 1, y: 0 });
  const d = cleanMove(1, 1);
  assert.ok(Math.hypot(d.x, d.y) <= 1.01);
  assert.deepEqual(cleanMove("x", NaN), { x: 0, y: 0 });
});

test("points: only small whole-number changes, total stays in range", async () => {
  const { cleanDelta, addPoints, POINT_MAX, POINT_MIN } = await import("../src/lib.js");
  assert.equal(cleanDelta(3), 3);
  assert.equal(cleanDelta(-1), -1);
  assert.equal(cleanDelta(0), 0);
  assert.equal(cleanDelta(11), 0);
  assert.equal(cleanDelta(1.5), 0);
  assert.equal(cleanDelta("5"), 5);
  assert.equal(addPoints(undefined, 2), 2);
  assert.equal(addPoints(POINT_MAX, 5), POINT_MAX);
  assert.equal(addPoints(POINT_MIN, -5), POINT_MIN);
});
