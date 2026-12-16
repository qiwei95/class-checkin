import * as THREE from "three";
import QRCode from "qrcode";
import { initTimer, toggleTimerPanel, timerEscape, refreshTimer } from "./timer.js";
import { t, setLang, getLang, deviceLang, dateLocale, serverMsg } from "./i18n.js";
import { renderMessages } from "./chat.js";

setLang(deviceLang());
import { SKINS, HAIRS, SHIRTS, REACTION_EMOJI, getCode, escapeHtml, randomLook, seatLabel, colOrder, icon } from "./shared.js";

const code = getCode();
const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

// ---------- 老师权限（链接 # 后面的 k=，不会传到服务器） ----------
let adminKey = null;
{
  const h = new URLSearchParams(location.hash.slice(1));
  const k = h.get("k");
  if (k && code) {
    localStorage.setItem("roll-admin-" + code, k);
    history.replaceState(null, "", location.pathname + location.search);
  }
  adminKey = code ? localStorage.getItem("roll-admin-" + code) : null;
  // 已经开着大屏幕时再贴上老师链接（只改了 # 后面），重新载入才会生效
  window.addEventListener("hashchange", () => location.hash.includes("k=") && location.reload());
}

// ---------- three.js 基本设置 ----------
const canvas = $("scene");
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch {
  $("fatal").hidden = false;
  $("fatal").querySelector("p").textContent = t("scr.noWebgl");
  throw new Error("no webgl");
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#fde9d6");
const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 120);

scene.add(new THREE.HemisphereLight("#fff8ee", "#e0bfa0", 1.5));
const sun = new THREE.DirectionalLight("#fffaf0", 1.9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0008;
sun.shadow.radius = 3;
scene.add(sun, sun.target);

const gradientMap = (() => {
  const t = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const matCache = new Map();
function mat(color, opts) {
  const key = color + (opts ? JSON.stringify(opts) : "");
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshToonMaterial({ color, gradientMap, ...opts }));
  return matCache.get(key);
}
function mesh(geo, material, { cast = true, receive = false } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

// ---------- 课室布局 ----------
const SX = 1.95; // 左右座位间距
const SZ = 1.85; // 前后座位间距
const KID_SCALE = 1.3;
let COLS = 6;
let ROWS = 5;
let COL_ORDER = [2, 3, 1, 4, 0, 5];
let roomGroup = null;
let door = null;
let layout = {};

function setCols(capacity) {
  COLS = capacity > 48 ? 8 : 6;
  COL_ORDER = colOrder(COLS);
}

function seatPos(seat) {
  const r = Math.floor(seat / COLS);
  const c = COL_ORDER[seat % COLS];
  return { r, c, x: (c - (COLS - 1) / 2) * SX, z: r * SZ };
}

function canvasTexture(w, h, draw) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const FONT = '"Nunito", ui-rounded, "SF Pro Rounded", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif';

function floorTexture() {
  const t = canvasTexture(512, 512, (g, w, h) => {
    const plank = 64;
    for (let y = 0; y < h; y += plank) {
      const off = (y / plank) % 2 ? 160 : 0;
      for (let x = -off; x < w; x += 320) {
        const l = 78 + Math.random() * 6;
        g.fillStyle = `hsl(30, 52%, ${l}%)`;
        g.fillRect(x, y, 320, plank);
        g.fillStyle = "rgba(150,100,60,.25)";
        g.fillRect(x, y, 2, plank);
      }
      g.fillStyle = "rgba(150,100,60,.3)";
      g.fillRect(0, y, w, 2);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

let crestTex = null;
function crestTexture() {
  if (!crestTex) {
    crestTex = new THREE.TextureLoader().load("/brand/crest.png");
    crestTex.colorSpace = THREE.SRGBColorSpace;
    crestTex.anisotropy = 4;
    crestTex.userData.shared = true;
  }
  return crestTex;
}

function bannerTexture(text) {
  return canvasTexture(1024, 200, (g, w, h) => {
    g.fillStyle = "#fff7ec";
    roundRect(g, 6, 6, w - 12, h - 12, 40);
    g.fill();
    g.lineWidth = 10;
    g.strokeStyle = "#ffb38a";
    g.stroke();
    g.fillStyle = "#5b3b52";
    g.textAlign = "center";
    g.textBaseline = "middle";
    let size = 84;
    do {
      g.font = `800 ${size}px ${FONT}`;
      size -= 4;
    } while (g.measureText(text).width > w - 120 && size > 30);
    g.fillText(text, w / 2, h / 2 + 4);
    // 两边小花
    for (const x of [44, w - 44]) {
      g.fillStyle = "#ff9fb5";
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        g.beginPath();
        g.arc(x + Math.cos(a) * 14, h / 2 + Math.sin(a) * 14, 11, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "#ffd966";
      g.beginPath();
      g.arc(x, h / 2, 10, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

const deskGeo = {
  top: new THREE.BoxGeometry(1.05, 0.07, 0.6),
  panel: new THREE.BoxGeometry(1.0, 0.36, 0.04),
  leg: new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6),
  seat: new THREE.BoxGeometry(0.5, 0.06, 0.44),
  back: new THREE.BoxGeometry(0.5, 0.36, 0.05),
  cLeg: new THREE.CylinderGeometry(0.025, 0.025, 0.34, 6),
};

function makeDeskSet(x, z, colorIdx) {
  const g = new THREE.Group();
  const top = mesh(deskGeo.top, mat("#f3cfa2"), { receive: true });
  top.position.set(0, 0.64, -0.46);
  const panel = mesh(deskGeo.panel, mat(["#9fd8c8", "#ffc8a8", "#c9c2f2"][colorIdx % 3]));
  panel.position.set(0, 0.42, -0.74);
  g.add(top, panel);
  for (const [lx, lz] of [[-0.46, -0.72], [0.46, -0.72], [-0.46, -0.2], [0.46, -0.2]]) {
    const l = mesh(deskGeo.leg, mat("#8a8fa3"), { cast: false });
    l.position.set(lx, 0.3, lz);
    g.add(l);
  }
  const seat = mesh(deskGeo.seat, mat("#e9a46e"), { receive: true });
  seat.position.set(0, 0.34, 0.08);
  const back = mesh(deskGeo.back, mat("#e9a46e"));
  back.position.set(0, 0.6, 0.3);
  g.add(seat, back);
  for (const [lx, lz] of [[-0.21, -0.12], [0.21, -0.12], [-0.21, 0.27], [0.21, 0.27]]) {
    const l = mesh(deskGeo.cLeg, mat("#8a8fa3"), { cast: false });
    l.position.set(lx, 0.17, lz);
    g.add(l);
  }
  g.position.set(x, 0, z);
  return g;
}

let roomLang = null;
function buildRoom(className) {
  roomLang = getLang();
  if (roomGroup) {
    scene.remove(roomGroup);
    const sharedGeo = new Set(Object.values(deskGeo));
    const sharedMat = new Set(matCache.values());
    roomGroup.traverse((o) => {
      if (!o.isMesh) return;
      if (!sharedGeo.has(o.geometry)) o.geometry.dispose();
      if (!sharedMat.has(o.material)) {
        if (o.material.map && !o.material.map.userData.shared) o.material.map.dispose();
        o.material.dispose();
      }
    });
  }
  roomGroup = new THREE.Group();
  const W = COLS * SX + 2.6;
  const lastZ = (ROWS - 1) * SZ;
  const backZ = lastZ + 2.6;
  const frontZ = -3.2;
  const depth = backZ - frontZ + 8;
  layout = { W, backZ, backAisleZ: lastZ + 1.35, doorX: -W / 2 + 1.25 };

  const ftex = floorTexture();
  ftex.repeat.set(W / 4, depth / 4);
  const floor = mesh(new THREE.PlaneGeometry(W, depth), new THREE.MeshToonMaterial({ map: ftex, gradientMap }), { cast: false, receive: true });
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, backZ - depth / 2);
  roomGroup.add(floor);

  // 后墙（镜头面对它）
  const wallH = 4.2;
  const backWall = mesh(new THREE.PlaneGeometry(W, wallH), mat("#fff1df"), { cast: false, receive: true });
  backWall.position.set(0, wallH / 2, backZ);
  backWall.rotation.y = Math.PI;
  roomGroup.add(backWall);
  const skirting = mesh(new THREE.BoxGeometry(W, 0.18, 0.05), mat("#e8b48a"), { cast: false });
  skirting.position.set(0, 0.09, backZ - 0.03);
  roomGroup.add(skirting);

  // 左右墙
  for (const side of [-1, 1]) {
    const wall = mesh(new THREE.PlaneGeometry(depth, wallH), mat(side < 0 ? "#d9f0e4" : "#e4e0fa"), { cast: false, receive: true });
    wall.position.set((side * W) / 2, wallH / 2, backZ - depth / 2);
    wall.rotation.y = -side * Math.PI / 2;
    roomGroup.add(wall);
  }

  // 门（左后方），会开关
  const doorW = 1.1, doorH = 2.1;
  const frame = mesh(new THREE.BoxGeometry(doorW + 0.18, doorH + 0.1, 0.06), mat("#b9805a"), { cast: false });
  frame.position.set(layout.doorX, (doorH + 0.1) / 2, backZ - 0.02);
  const hole = mesh(new THREE.PlaneGeometry(doorW, doorH), mat("#6d5560"), { cast: false });
  hole.position.set(layout.doorX, doorH / 2, backZ - 0.055);
  hole.rotation.y = Math.PI;
  const hinge = new THREE.Group();
  hinge.position.set(layout.doorX + doorW / 2, 0, backZ - 0.07);
  const leaf = mesh(new THREE.BoxGeometry(doorW, doorH, 0.06), mat("#f0a879"));
  leaf.position.set(-doorW / 2, doorH / 2, 0);
  const knob = mesh(new THREE.SphereGeometry(0.05, 10, 8), mat("#ffd966"));
  knob.position.set(-doorW + 0.15, doorH / 2, -0.06);
  const win = mesh(new THREE.PlaneGeometry(0.5, 0.5), mat("#bfe6ff", { emissive: "#9fd4ff", emissiveIntensity: 0.3 }), { cast: false });
  win.position.set(-doorW / 2, doorH * 0.72, -0.035);
  win.rotation.y = Math.PI;
  hinge.add(leaf, knob, win);
  roomGroup.add(frame, hole, hinge);
  door = { hinge, angle: 0, openUntil: 0 };

  const sign = mesh(new THREE.PlaneGeometry(1.4, 0.38), new THREE.MeshBasicMaterial({ map: canvasTexture(420, 114, (g, w, h) => {
    g.fillStyle = "#7ed99b";
    roundRect(g, 4, 4, w - 8, h - 8, 30);
    g.fill();
    g.fillStyle = "#fff";
    g.font = `800 54px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(getLang() === "en" ? "IN" : "入口 IN", w / 2, h / 2 + 3);
  }), transparent: true }), { cast: false });
  sign.position.set(layout.doorX, doorH + 0.35, backZ - 0.04);
  sign.rotation.y = Math.PI;
  roomGroup.add(sign);

  // 横幅：课室名
  const bw = Math.min(W - 4.2, 7.5);
  const banner = mesh(new THREE.PlaneGeometry(bw, bw * 200 / 1024), new THREE.MeshBasicMaterial({ map: bannerTexture(getLang() === "en" ? "Welcome to class!" : "欢迎来上课 · Welcome!"), transparent: true }), { cast: false });
  banner.position.set(0.9, 3.05, backZ - 0.04);
  banner.rotation.y = Math.PI;
  roomGroup.add(banner);

  // 校徽（public/brand/crest.png）挂在门和横幅中间
  const crestH = 1.7;
  const crest = mesh(new THREE.PlaneGeometry(crestH * 358 / 512, crestH), new THREE.MeshBasicMaterial({ map: crestTexture(), transparent: true }), { cast: false });
  crest.position.set((layout.doorX + doorW / 2 + 0.9 - bw / 2) / 2, 2.75, backZ - 0.04);
  crest.rotation.y = Math.PI;
  roomGroup.add(crest);

  // 时钟
  const clock = new THREE.Group();
  const face = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 28), mat("#ffffff"), { cast: false });
  face.rotation.x = Math.PI / 2;
  const rim = mesh(new THREE.TorusGeometry(0.34, 0.045, 8, 28), mat("#ff9fb5"), { cast: false });
  const hand1 = mesh(new THREE.BoxGeometry(0.03, 0.2, 0.02), mat("#5b3b52"), { cast: false });
  hand1.position.set(0, 0.09, -0.04);
  const hand2 = mesh(new THREE.BoxGeometry(0.03, 0.15, 0.02), mat("#5b3b52"), { cast: false });
  hand2.rotation.z = -1.2;
  hand2.position.set(0.065, 0.025, -0.04);
  clock.add(face, rim, hand1, hand2);
  clock.position.set(W / 2 - 1.3, 2.2, backZ - 0.06);
  roomGroup.add(clock);

  // 右墙窗户
  for (let i = 0; i < Math.ceil(depth / 4.5); i++) {
    const z = backZ - 2 - i * 4.2;
    const wf = mesh(new THREE.BoxGeometry(0.08, 1.5, 2.0), mat("#ffffff"), { cast: false });
    wf.position.set(W / 2 - 0.03, 2.1, z);
    const glass = mesh(new THREE.PlaneGeometry(1.8, 1.3), mat("#bfe6ff", { emissive: "#bfe6ff", emissiveIntensity: 0.5 }), { cast: false });
    glass.position.set(W / 2 - 0.08, 2.1, z);
    glass.rotation.y = -Math.PI / 2;
    const bar = mesh(new THREE.BoxGeometry(0.04, 1.3, 0.05), mat("#ffffff"), { cast: false });
    bar.position.set(W / 2 - 0.1, 2.1, z);
    roomGroup.add(wf, glass, bar);
  }

  // 植物
  for (const x of [W / 2 - 0.6, -W / 2 + 2.4]) {
    const pot = mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.36, 14), mat("#ff9f80"));
    pot.position.set(x, 0.18, backZ - 0.45);
    roomGroup.add(pot);
    for (let i = 0; i < 4; i++) {
      const leafM = mesh(new THREE.SphereGeometry(0.2, 10, 8), mat("#6cc58a"));
      leafM.position.set(x + Math.cos(i * 1.7) * 0.12, 0.5 + i * 0.1, backZ - 0.45 + Math.sin(i * 1.7) * 0.12);
      leafM.scale.set(1, 1.3, 1);
      roomGroup.add(leafM);
    }
  }

  // 桌椅
  for (let s = 0; s < ROWS * COLS; s++) {
    const p = seatPos(s);
    roomGroup.add(makeDeskSet(p.x, p.z, p.r + p.c));
  }

  scene.add(roomGroup);

  // 阴影范围
  const span = Math.max(W, backZ - frontZ) / 2 + 2;
  const cx = 0, cz = (backZ + frontZ) / 2;
  sun.position.set(cx - 6, 14, cz - 8);
  sun.target.position.set(cx, 0, cz);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 50 });
  sun.shadow.camera.updateProjectionMatrix();
  fitCamera();
}

let camBase = new THREE.Vector3();
let camTarget = new THREE.Vector3();
function fitCamera() {
  const aspect = camera.aspect || 16 / 9;
  const W = layout.W;
  const depth = layout.backZ + 2;
  const tz = (ROWS - 1) * SZ * 0.5 + 0.9;
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const distW = (W / 2 + 0.6) / (halfH * aspect);
  const distD = depth * 0.62 / halfH;
  const portrait = aspect < 1;
  const dist = Math.max(distW, distD) * (portrait ? 0.66 : 0.8);
  // 手机直放时镜头抬高一点，课室才不会太扁
  const dir = (portrait ? new THREE.Vector3(0, 0.92, -0.4) : new THREE.Vector3(0, 0.54, -0.84)).normalize();
  camTarget.set(0, 1.1, tz);
  camBase.copy(camTarget).addScaledVector(dir, dist);
}

// ---------- 小人 ----------
const geo = {
  leg: new THREE.CapsuleGeometry(0.075, 0.2, 4, 10),
  shoe: new THREE.SphereGeometry(0.085, 12, 8),
  torso: new THREE.CapsuleGeometry(0.2, 0.16, 6, 16),
  arm: new THREE.CapsuleGeometry(0.062, 0.17, 4, 10),
  hand: new THREE.SphereGeometry(0.07, 10, 8),
  head: new THREE.SphereGeometry(0.32, 32, 24),
  cap: new THREE.SphereGeometry(0.338, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
  fringe: new THREE.SphereGeometry(0.12, 12, 8),
  eye: new THREE.SphereGeometry(0.045, 12, 10),
  shine: new THREE.SphereGeometry(0.016, 8, 6),
  blush: new THREE.SphereGeometry(0.055, 12, 8),
  mouth: new THREE.TorusGeometry(0.045, 0.013, 6, 14, Math.PI),
  bun: new THREE.SphereGeometry(0.13, 16, 12),
  tail: new THREE.CapsuleGeometry(0.085, 0.2, 4, 10),
  tie: new THREE.TorusGeometry(0.07, 0.025, 6, 12),
  longHair: new THREE.SphereGeometry(0.33, 24, 16),
};
const blushMat = new THREE.MeshBasicMaterial({ color: "#ff9aa2", transparent: true, opacity: 0.65 });
const eyeMat = new THREE.MeshBasicMaterial({ color: "#2a2230" });
const whiteMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
const mouthMat = new THREE.MeshBasicMaterial({ color: "#8a3b3b" });

function nameTag(name, color, points = 0) {
  const pad = 34, fontSize = 64;
  const probe = document.createElement("canvas").getContext("2d");
  probe.font = `800 ${fontSize}px ${FONT}`;
  const tw = Math.min(probe.measureText(name).width, 900);
  // 有积分时名牌右边多一个金色小圆角块：★ 12
  const ptsText = points ? `★ ${points}` : "";
  probe.font = `900 54px ${FONT}`;
  const pw = ptsText ? Math.ceil(probe.measureText(ptsText).width) + 40 : 0;
  const nameW = Math.ceil(tw + pad * 2), w = nameW + (pw ? pw + 10 : 0), h = 104;
  const tex = canvasTexture(w, h + 16, (g) => {
    g.fillStyle = "rgba(0,0,0,.12)";
    roundRect(g, 6, 12, w - 12, h - 6, 44);
    g.fill();
    g.fillStyle = "#ffffff";
    roundRect(g, 4, 4, w - 8, h - 8, 44);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = color;
    g.stroke();
    g.fillStyle = "#4a3346";
    g.font = `800 ${fontSize}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(name, nameW / 2, h / 2 + 3, nameW - pad * 2);
    if (pw) {
      const x = nameW + 2;
      g.fillStyle = points > 0 ? "#ffd84d" : "#ffd3dc";
      roundRect(g, x, 10, pw, h - 20, 32);
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = points > 0 ? "#e0a800" : "#e07a93";
      g.stroke();
      g.fillStyle = points > 0 ? "#6b4e00" : "#8a2440";
      g.font = `900 54px ${FONT}`;
      g.fillText(ptsText, x + pw / 2, h / 2 + 3);
    }
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  const H = 0.36;
  sp.scale.set(H * (w / (h + 16)), H, 1);
  sp.renderOrder = 10;
  return sp;
}

function heartSprite() {
  const tex = canvasTexture(128, 128, (g) => {
    g.fillStyle = "#ff6f91";
    g.beginPath();
    g.moveTo(64, 112);
    g.bezierCurveTo(8, 72, 8, 24, 40, 20);
    g.bezierCurveTo(56, 18, 64, 32, 64, 40);
    g.bezierCurveTo(64, 32, 72, 18, 88, 20);
    g.bezierCurveTo(120, 24, 120, 72, 64, 112);
    g.fill();
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.renderOrder = 11;
  return sp;
}

function onSphere(cx, cy, cz, r, dx, dy, dz) {
  const v = new THREE.Vector3(dx, dy, dz).normalize().multiplyScalar(r);
  return new THREE.Vector3(cx + v.x, cy + v.y, cz + v.z);
}

class Kid {
  constructor(student) {
    this.student = student;
    this.id = student.id;
    this.phase = Math.random() * 10;
    this.root = new THREE.Group();
    this.root.userData.kid = this; // 点小人给分时用来认人
    this.root.scale.setScalar(KID_SCALE);
    this.build();
    scene.add(this.root);
  }

  build() {
    const look = this.student.look;
    const skin = mat(SKINS[look.skin]);
    const hair = mat(HAIRS[look.hair]);
    const shirtColor = SHIRTS[look.shirt];
    const shirt = mat(shirtColor);
    const pants = mat("#55628a");
    const shoe = mat("#4a4058");

    const body = new THREE.Group();
    this.root.add(body);
    this.body = body;

    const mkLeg = (x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.38, 0);
      const leg = mesh(geo.leg, pants);
      leg.position.y = -0.17;
      const s = mesh(geo.shoe, shoe);
      s.scale.set(1, 0.7, 1.35);
      s.position.set(0, -0.33, -0.04);
      pivot.add(leg, s);
      body.add(pivot);
      return pivot;
    };
    this.legL = mkLeg(-0.1);
    this.legR = mkLeg(0.1);

    const torso = mesh(geo.torso, shirt);
    torso.position.y = 0.6;
    torso.scale.set(1.05, 1, 0.85);
    body.add(torso);

    const mkArm = (x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.78, 0);
      const arm = mesh(geo.arm, shirt);
      arm.position.y = -0.13;
      const hand = mesh(geo.hand, skin);
      hand.position.y = -0.28;
      pivot.add(arm, hand);
      pivot.rotation.z = x > 0 ? 0.18 : -0.18;
      body.add(pivot);
      return pivot;
    };
    this.armL = mkArm(-0.25);
    this.armR = mkArm(0.25);

    // 头（脸朝 -z，也就是朝镜头/黑板）
    const head = new THREE.Group();
    head.position.y = 0.86;
    body.add(head);
    this.head = head;
    const C = 0.3;
    const h = mesh(geo.head, skin);
    h.position.y = C;
    head.add(h);

    const eyes = [];
    for (const sx of [-1, 1]) {
      const e = mesh(geo.eye, eyeMat, { cast: false });
      e.position.copy(onSphere(0, C, 0, 0.3, sx * 0.36, 0.02, -1));
      e.scale.set(1, 1.3, 0.6);
      const sh = mesh(geo.shine, whiteMat, { cast: false });
      sh.position.set(0.014, 0.022, -0.035);
      e.add(sh);
      head.add(e);
      eyes.push(e);
      const b = mesh(geo.blush, blushMat, { cast: false });
      b.position.copy(onSphere(0, C, 0, 0.3, sx * 0.62, -0.28, -0.8));
      b.scale.set(1, 0.6, 0.3);
      b.lookAt(new THREE.Vector3(0, C, 0).multiplyScalar(1));
      head.add(b);
    }
    this.eyes = eyes;
    const mouth = mesh(geo.mouth, mouthMat, { cast: false });
    mouth.position.copy(onSphere(0, C, 0, 0.318, 0, -0.32, -1));
    mouth.rotation.set(-0.25, 0, Math.PI);
    head.add(mouth);

    // 头发
    const cap = mesh(geo.cap, hair);
    cap.position.y = C;
    cap.rotation.x = 0.42;
    head.add(cap);
    for (const fx of [-0.15, 0, 0.15]) {
      const f = mesh(geo.fringe, hair);
      f.position.copy(onSphere(0, C, 0, 0.29, fx, 0.62, -0.75));
      f.scale.set(1.25, 0.6, 0.75);
      head.add(f);
    }
    const st = look.style;
    if (st === 1) {
      const bun = mesh(geo.bun, hair);
      bun.position.set(0, C + 0.36, 0.06);
      head.add(bun);
    } else if (st === 2) {
      for (const sx of [-1, 1]) {
        const tail = mesh(geo.tail, hair);
        tail.position.set(sx * 0.36, C - 0.02, 0.06);
        tail.rotation.z = sx * 0.35;
        const tie = mesh(geo.tie, mat(shirtColor));
        tie.position.set(sx * 0.33, C + 0.12, 0.06);
        tie.rotation.set(Math.PI / 2, 0, sx * 0.35);
        head.add(tail, tie);
      }
    } else if (st === 3) {
      const lh = mesh(geo.longHair, hair);
      lh.position.set(0, C - 0.12, 0.08);
      lh.scale.set(1.05, 1.25, 0.8);
      head.add(lh);
    }

    // 名牌
    this.tagColor = shirtColor;
    this.tag = nameTag(this.student.name, shirtColor, this.student.points || 0);
    this.tag.position.y = 1.78;
    this.root.add(this.tag);

    // 举手时头旁边冒出的泡泡
    this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTexture("🙋", true), depthTest: false, transparent: true }));
    this.bubble.renderOrder = 12;
    this.bubble.position.set(0.62, 1.95, 0);
    this.bubble.scale.setScalar(0.001);
    this.root.add(this.bubble);
    this.handW = 0;
  }

  // 积分变了：只换名牌
  setPoints(points) {
    if ((this.student.points || 0) === points) return;
    this.student.points = points;
    this.root.remove(this.tag);
    this.tag.material.map.dispose();
    this.tag.material.dispose();
    this.tag = nameTag(this.student.name, this.tagColor, points);
    this.tag.position.y = 1.78;
    this.root.add(this.tag);
  }

  rebuild(student) {
    this.student = student;
    this.disposeSprites();
    this.root.remove(...this.root.children);
    this.build();
    this.pop = 0;
  }

  disposeSprites() {
    this.tag.material.map.dispose();
    this.tag.material.dispose();
    this.bubble.material.dispose(); // 贴图是共用的，不释放
    if (this.heart) {
      this.heart.material.map.dispose();
      this.heart.material.dispose();
      this.heart = null;
    }
  }

  dispose() {
    scene.remove(this.root);
    this.disposeSprites();
  }
}

// ---------- 动作 ----------
const kids = new Map();
if (params.has("debug")) window.__kids = kids; // 测试用：网址加 ?debug 可以在 console 看小人状态
const spawnQueue = [];
let lastSpawnAt = -10;
let clockT = 0;
const WALK_SPEED = 2.7;

function sitPose(k, s) {
  // s: 0 = 站, 1 = 坐
  k.legL.rotation.x = k.legR.rotation.x = s * Math.PI / 2;
  k.armL.rotation.x = k.armR.rotation.x = s * 1.05;
  k.body.position.y = s * -0.08;
}

function placeSeated(k) {
  const p = seatPos(k.student.seat);
  k.root.position.set(p.x, 0, p.z);
  k.root.rotation.y = 0;
  sitPose(k, 1);
  k.head.rotation.x = 0.32;
  k.state = "seated";
}

function pathToSeat(seat) {
  const p = seatPos(seat);
  const aisleX = p.x - SX / 2;
  const { doorX, backZ, backAisleZ } = layout;
  return [
    new THREE.Vector3(doorX, 0, backZ + 0.6),
    new THREE.Vector3(doorX, 0, backAisleZ),
    new THREE.Vector3(aisleX, 0, backAisleZ),
    new THREE.Vector3(aisleX, 0, p.z + 0.62),
    new THREE.Vector3(p.x, 0, p.z + 0.62),
  ];
}

function ensureRows(seat) {
  const need = Math.floor(seat / COLS) + 1;
  if (need > ROWS) {
    ROWS = need;
    buildRoom(classInfo.name);
    for (const k of kids.values()) {
      if (k.state === "seated") placeSeated(k);
      else if (k.state === "walk") {
        k.path = [k.root.position.clone(), ...pathToSeat(k.student.seat).slice(Math.max(k.wp, 1))];
        k.wp = 1;
      }
    }
  }
}

function addKid(student, animate) {
  if (kids.has(student.id)) return;
  ensureRows(student.seat);
  const k = new Kid(student);
  kids.set(student.id, k);
  if (!animate) {
    placeSeated(k);
    return;
  }
  k.state = "queued";
  k.root.visible = false;
  spawnQueue.push(k);
}

function startWalk(k) {
  k.path = pathToSeat(k.student.seat);
  k.root.position.copy(k.path[0]);
  k.root.rotation.y = 0;
  k.wp = 1;
  k.state = "walk";
  k.root.visible = true;
  k.root.scale.setScalar(KID_SCALE);
  door.openUntil = clockT + 2.2;
}

function removeKid(id) {
  const k = kids.get(id);
  if (!k) return;
  if (k.state === "queued") {
    spawnQueue.splice(spawnQueue.indexOf(k), 1);
    k.dispose();
    kids.delete(id);
    return;
  }
  if (k.leaving) return;
  k.leaving = true;
  resetArms(k);
  if (k.state === "roam" || k.state === "rise" || k.homing) {
    // 在课室里走动时被移除：从走道走去门口
    const pos = k.root.position;
    const ax = nearestAisleX(pos.x), { doorX, backZ, backAisleZ } = layout;
    k.path = [pos.clone().setY(0), new THREE.Vector3(ax, 0, pos.z), new THREE.Vector3(ax, 0, backAisleZ), new THREE.Vector3(doorX, 0, backAisleZ), new THREE.Vector3(doorX, 0, backZ + 0.6)];
    pos.y = 0;
    sitPose(k, 0);
    k.wp = 1;
    k.state = "walkOut";
    door.openUntil = clockT + 6;
    return;
  }
  if (k.state === "walk" || k.state === "sitDown") {
    // 还没坐好就被移除：直接掉头走出去
    const back = k.state === "walk" ? k.path.slice(0, k.wp).reverse() : pathToSeat(k.student.seat).reverse();
    k.path = [k.root.position.clone().setY(0), ...back];
    k.root.position.y = 0;
    sitPose(k, 0);
    k.wp = 1;
    k.state = "walkOut";
    door.openUntil = clockT + 6;
    return;
  }
  k.state = "standUp";
  k.t = 0;
}

function angleLerp(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function walkStep(k, dt) {
  const target = k.path[k.wp];
  const pos = k.root.position;
  const dx = target.x - pos.x, dz = target.z - pos.z;
  const dist = Math.hypot(dx, dz);
  const step = WALK_SPEED * dt;
  if (dist > 0.001) k.root.rotation.y = angleLerp(k.root.rotation.y, Math.atan2(-dx, -dz), Math.min(1, dt * 12));
  if (dist <= step) {
    pos.set(target.x, 0, target.z);
    k.wp++;
    if (k.wp >= k.path.length) return true;
  } else {
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;
  }
  walkAnim(k, dt, 1);
  return false;
}

function walkAnim(k, dt, rate) {
  k.phase += dt * 11 * rate;
  const sw = Math.sin(k.phase);
  k.legL.rotation.x = sw * 0.6;
  k.legR.rotation.x = -sw * 0.6;
  k.armL.rotation.x = -sw * 0.7;
  k.armR.rotation.x = sw * 0.7;
  k.body.position.y = Math.abs(Math.cos(k.phase)) * 0.06;
  k.head.rotation.z = sw * 0.06;
  k.head.rotation.x = 0.12;
}

// ---------- 学生用手机摇杆在课室里走 ----------
const ROAM_SPEED = 2.3;
const ROAM_IDLE = 20; // 20 秒没动就自己走回座位
const KID_R = 0.22; // 小人的「身体半径」，用来挡桌子

// 课桌（连椅子）占的范围，小人不能穿过去
function pushOutOfDesks(pos) {
  const n = ROWS * COLS;
  for (let s = 0; s < n; s++) {
    const p = seatPos(s);
    if (Math.abs(pos.x - p.x) > 1.2 || Math.abs(pos.z - p.z) > 1.5) continue;
    const x0 = p.x - 0.5, x1 = p.x + 0.5, z0 = p.z - 0.8, z1 = p.z + 0.32;
    const cx = Math.max(x0, Math.min(pos.x, x1)), cz = Math.max(z0, Math.min(pos.z, z1));
    const dx = pos.x - cx, dz = pos.z - cz;
    const d = Math.hypot(dx, dz);
    if (d >= KID_R) continue;
    if (d > 1e-4) {
      pos.x = cx + (dx / d) * KID_R;
      pos.z = cz + (dz / d) * KID_R;
    } else {
      // 中心跑进桌子里：从最近的一边推出去
      const opts = [[pos.x - x0 + KID_R, -1, 0], [x1 - pos.x + KID_R, 1, 0], [pos.z - z0 + KID_R, 0, -1], [z1 - pos.z + KID_R, 0, 1]];
      opts.sort((a, b) => a[0] - b[0]);
      pos.x += opts[0][1] * opts[0][0];
      pos.z += opts[0][2] * opts[0][0];
    }
  }
  const halfW = layout.W / 2 - 0.45;
  pos.x = Math.max(-halfW, Math.min(halfW, pos.x));
  pos.z = Math.max(-1.6, Math.min(layout.backZ - 0.5, pos.z));
}

// 小人跑出画面多少（0 = 整个人都看得到）。镜头近的地方看得比较窄，前面两个角会出画
const _proj = new THREE.Vector3();
function offScreen(x, z) {
  _proj.set(x, 0, z).project(camera);
  let o = Math.max(0, -0.94 - _proj.y) + Math.max(0, Math.abs(_proj.x) - 0.9);
  _proj.set(x, 2.6, z).project(camera);
  o += Math.max(0, Math.abs(_proj.x) - 0.9) + Math.max(0, _proj.y - 0.95);
  return o;
}

// 最近的走道（两排桌子中间那条直路）
function nearestAisleX(x) {
  const n = Math.max(0, Math.min(COLS, Math.round(x / SX + COLS / 2)));
  return (n - COLS / 2) * SX;
}

function roamInput(k, x, y) {
  if (!k || k.leaving || k.state === "queued") return;
  k.input = { x, y, at: clockT };
  const moving = Math.abs(x) > 0.05 || Math.abs(y) > 0.05;
  if (!moving) return;
  if (k.state === "seated") {
    resetArms(k);
    k.state = "rise";
    k.t = 0;
    if (spotlight?.k === k) closeSpotlight();
  } else if (k.state === "walk" && k.homing) {
    // 走回座位途中又推摇杆：继续自由走
    k.homing = false;
    k.state = "roam";
    k.roamIdle = 0;
  }
}

function goHome(k) {
  if (!k || k.leaving) return;
  if (k.state !== "roam" && k.state !== "rise") return;
  const pos = k.root.position;
  const p = seatPos(k.student.seat);
  const ax = nearestAisleX(pos.x), gz = p.z + 0.62;
  k.path = [pos.clone().setY(0), new THREE.Vector3(ax, 0, pos.z), new THREE.Vector3(ax, 0, gz), new THREE.Vector3(p.x, 0, gz)];
  k.wp = 1;
  k.homing = true;
  k.state = "walk";
  sitPose(k, 0);
  pos.y = 0;
}

function allHome() {
  for (const k of kids.values()) goHome(k);
}

function roamStep(k, dt) {
  const inp = k.input;
  let ix = 0, iz = 0;
  // 0.7 秒没收到手机讯息就当作放手（避免网络掉了一直走）
  if (inp && clockT - inp.at < 0.7) {
    ix = -inp.x; // 大屏幕镜头在课室前面：屏幕右边 = 世界的 -x
    iz = inp.y;
  }
  k.vel ||= { x: 0, z: 0 };
  const a = Math.min(1, dt * 8);
  k.vel.x += (ix * ROAM_SPEED - k.vel.x) * a;
  k.vel.z += (iz * ROAM_SPEED - k.vel.z) * a;
  const sp = Math.hypot(k.vel.x, k.vel.z);
  if (Math.hypot(ix, iz) > 0.05) k.roamIdle = 0;
  else k.roamIdle = (k.roamIdle || 0) + dt;
  if (k.roamIdle > ROAM_IDLE) return goHome(k);
  const pos = k.root.position;
  const ox = pos.x, oz = pos.z, before = offScreen(ox, oz);
  pos.x += k.vel.x * dt;
  pos.z += k.vel.z * dt;
  pos.y = 0;
  pushOutOfDesks(pos);
  // 不准走出画面：先试只走左右或只走前后（贴着边滑），都不行就站住
  if (offScreen(pos.x, pos.z) > before + 1e-4) {
    const nx = pos.x, nz = pos.z;
    let ok = false;
    for (const [tx, tz] of [[nx, oz], [ox, nz]]) {
      pos.set(tx, 0, tz);
      pushOutOfDesks(pos);
      if (offScreen(pos.x, pos.z) <= before + 1e-4) { ok = true; break; }
    }
    if (!ok) pos.set(ox, 0, oz);
  }
  if (sp > 0.08) {
    k.root.rotation.y = angleLerp(k.root.rotation.y, Math.atan2(-k.vel.x, -k.vel.z), Math.min(1, dt * 12));
    walkAnim(k, dt, Math.min(1.2, sp / ROAM_SPEED + 0.25));
  } else {
    // 站着不动：手脚慢慢放回来，轻轻晃
    const b = Math.min(1, dt * 8);
    for (const limb of [k.legL, k.legR, k.armL, k.armR]) limb.rotation.x += (0 - limb.rotation.x) * b;
    k.body.position.y = Math.sin(clockT * 2 + k.phase) * 0.01;
    k.head.rotation.z += (0 - k.head.rotation.z) * b;
    k.head.rotation.x += (0.05 - k.head.rotation.x) * b;
  }
}

function spawnHeart(k) {
  const h = heartSprite();
  h.scale.setScalar(0.01);
  h.position.set(0, 2.0, 0);
  k.root.add(h);
  k.heart = h;
  k.heartT = 0;
}

function updateKid(k, dt) {
  switch (k.state) {
    case "rise": {
      k.t += dt / 0.4;
      const t = Math.min(k.t, 1);
      sitPose(k, 1 - t);
      const p = seatPos(k.student.seat);
      k.root.position.set(p.x, Math.sin(t * Math.PI) * 0.2, p.z + t * 0.62);
      if (t >= 1) {
        k.root.position.y = 0;
        k.state = "roam";
        k.roamIdle = 0;
        k.vel = { x: 0, z: 0 };
      }
      break;
    }
    case "roam":
      roamStep(k, dt);
      break;
    case "walk":
      if (walkStep(k, dt)) {
        k.homing = false;
        k.state = "sitDown";
        k.t = 0;
        k.sitFrom = k.root.position.clone();
        k.sitFromRot = k.root.rotation.y;
      }
      break;
    case "sitDown": {
      k.t += dt / 0.7;
      const t = Math.min(k.t, 1);
      const e = t * t * (3 - 2 * t);
      const p = seatPos(k.student.seat);
      k.root.position.set(p.x, Math.sin(t * Math.PI) * 0.28, THREE.MathUtils.lerp(k.sitFrom.z, p.z, e));
      k.root.rotation.y = angleLerp(k.sitFromRot, 0, e);
      sitPose(k, e);
      k.head.rotation.z = 0;
      if (t >= 1) {
        placeSeated(k);
        spawnHeart(k);
        chime();
      }
      break;
    }
    case "standUp": {
      k.t += dt / 0.5;
      const t = Math.min(k.t, 1);
      sitPose(k, 1 - t);
      const p = seatPos(k.student.seat);
      k.root.position.set(p.x, Math.sin(t * Math.PI) * 0.2, p.z + t * 0.62);
      if (t >= 1) {
        k.path = pathToSeat(k.student.seat).reverse();
        k.root.position.copy(k.path[0]);
        k.wp = 1;
        k.state = "walkOut";
        door.openUntil = clockT + 6;
      }
      break;
    }
    case "walkOut":
      if (walkStep(k, dt)) {
        k.dispose();
        kids.delete(k.id);
      }
      break;
    case "seated": {
      const t = clockT + k.phase;
      // 有同学正走进来时，大家转头看
      let look = Math.sin(t * 0.45) * 0.3;
      if (watchTarget) {
        const dx = watchTarget.x - k.root.position.x, dz = watchTarget.z - k.root.position.z;
        const a = Math.atan2(-dx, -dz);
        look = THREE.MathUtils.clamp(a, -0.75, 0.75);
        if (Math.abs(a) > 2.6) look = 0.75 * Math.sign(k.root.position.x - watchTarget.x || 1);
      }
      k.head.rotation.y = angleLerp(k.head.rotation.y, look, Math.min(1, dt * 3));
      k.head.rotation.z = Math.sin(t * 0.8) * 0.05;
      k.head.rotation.x += (0.32 - k.head.rotation.x) * Math.min(1, dt * 3);
      k.body.position.y = -0.08 + Math.sin(t * 1.6) * 0.008;
      const blink = (t % 4.3) < 0.12 ? 0.15 : 1.3;
      for (const e of k.eyes) e.scale.y = blink;
      if (spotlight && spotlight.k !== k && spotlight.revealed) {
        const dx = spotlight.k.root.position.x - k.root.position.x, dz = spotlight.k.root.position.z - k.root.position.z;
        k.head.rotation.y = angleLerp(k.head.rotation.y, THREE.MathUtils.clamp(Math.atan2(-dx, -dz), -1, 1), Math.min(1, dt * 4));
      }
      animateGesture(k, dt);
      break;
    }
  }
  updateBubble(k, dt);
  if (k.heart) {
    k.heartT += dt;
    const ht = k.heartT;
    k.heart.position.y = 2.0 + ht * 0.6;
    k.heart.scale.setScalar(Math.min(1, ht * 5) * 0.4);
    k.heart.material.opacity = Math.max(0, 1 - Math.max(0, ht - 0.8) / 0.7);
    if (ht > 1.5) {
      k.root.remove(k.heart);
      k.heart.material.map.dispose();
      k.heart.material.dispose();
      k.heart = null;
    }
  }
  if (k.pop !== undefined) {
    k.pop += dt * 3;
    const s = 1 + Math.sin(Math.min(k.pop, 1) * Math.PI) * 0.25;
    k.root.scale.setScalar(s * KID_SCALE);
    if (k.pop >= 1) {
      k.root.scale.setScalar(KID_SCALE);
      k.pop = undefined;
    }
  }
}

let watchTarget = null;

// ---------- 学生在手机上按的动作 ----------
const emojiTexCache = new Map();
function emojiTexture(emoji, withBubble = false) {
  const key = emoji + (withBubble ? "*" : "");
  if (!emojiTexCache.has(key)) {
    emojiTexCache.set(key, canvasTexture(160, 160, (g, w, h) => {
      if (withBubble) {
        g.fillStyle = "rgba(0,0,0,.12)";
        g.beginPath(); g.arc(w / 2, h / 2 + 5, 70, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#fff8c9";
        g.beginPath(); g.arc(w / 2, h / 2, 70, 0, Math.PI * 2); g.fill();
        g.lineWidth = 7; g.strokeStyle = "#f0cd5a"; g.stroke();
      }
      g.font = `${withBubble ? 84 : 120}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(emoji, w / 2, h / 2 + 6);
    }));
  }
  return emojiTexCache.get(key);
}

const floaters = [];
function floatEmoji(k, emoji, tex) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex || emojiTexture(emoji), depthTest: false, transparent: true }));
  sp.renderOrder = 13;
  const p = k.root.position;
  sp.position.set(p.x + (tex ? 0 : (Math.random() - 0.5) * 0.5), 2.95, p.z);
  scene.add(sp);
  floaters.push({ sp, t: 0, x: sp.position.x, wob: Math.random() * 6, own: Boolean(tex), wide: tex ? tex.image.width / tex.image.height : 1 });
}

// 「+3 ★」飘起来
function floatPoints(k, delta) {
  const text = (delta > 0 ? "+" : "−") + Math.abs(delta) + " ★";
  const tex = canvasTexture(300, 150, (g, w, h) => {
    g.font = `900 104px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 16;
    g.strokeStyle = "#ffffff";
    g.strokeText(text, w / 2, h / 2 + 4);
    g.fillStyle = delta > 0 ? "#e09b00" : "#d04a6a";
    g.fillText(text, w / 2, h / 2 + 4);
  });
  floatEmoji(k, "", tex);
}

function updateFloaters(dt) {
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.t += dt;
    const t = f.t / 1.8;
    f.sp.position.y = 2.95 + t * 1.5;
    f.sp.position.x = f.x + Math.sin(f.t * 5 + f.wob) * 0.12;
    const pop = Math.min(1, f.t * 6);
    const sc = 0.75 * (pop < 1 ? 0.3 + pop * 0.9 : 1);
    f.sp.scale.set(sc * f.wide, sc, 1);
    f.sp.material.opacity = Math.max(0, 1 - Math.max(0, t - 0.55) / 0.45);
    if (t >= 1) {
      scene.remove(f.sp);
      if (f.own) f.sp.material.map.dispose();
      f.sp.material.dispose();
      floaters.splice(i, 1);
    }
  }
}

// ---------- 聊天：讯息在小人头上冒出对话泡泡 ----------
function wrapLines(g, text, maxW, maxLines) {
  const lines = [];
  let line = "";
  let lastSpace = -1;
  for (const ch of Array.from(text)) {
    const next = line + ch;
    if (g.measureText(next).width <= maxW || !line) {
      line = next;
      if (ch === " ") lastSpace = Array.from(line).length - 1;
      continue;
    }
    // 英文尽量在空格断行，中文随便哪个字都可以断
    if (ch !== " " && lastSpace > 0) {
      const chars = Array.from(line);
      lines.push(chars.slice(0, lastSpace).join(""));
      line = chars.slice(lastSpace + 1).join("") + ch;
    } else {
      lines.push(line);
      line = ch === " " ? "" : ch;
    }
    lastSpace = -1;
  }
  if (line.trim()) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && g.measureText(last + "…").width > maxW) last = Array.from(last).slice(0, -1).join("");
    lines[maxLines - 1] = last + "…";
  }
  return lines.map((l) => l.trim());
}

function sayTexture(text, color) {
  const fontSize = 50, lineH = 62, padX = 34, padY = 24, tail = 28, maxW = 560;
  const probe = document.createElement("canvas").getContext("2d");
  probe.font = `800 ${fontSize}px ${FONT}`;
  const lines = wrapLines(probe, text, maxW, 3);
  const tw = Math.max(...lines.map((l) => probe.measureText(l).width), 60);
  const w = Math.ceil(tw + padX * 2) + 12, bh = lines.length * lineH + padY * 2;
  const h = bh + tail + 12;
  const tex = canvasTexture(w, h, (g) => {
    const bubble = (dx, dy) => {
      roundRect(g, 6 + dx, 6 + dy, w - 12, bh, 36);
      g.moveTo(w / 2 - 22 + dx, bh + 2 + dy);
      g.lineTo(w / 2 + dx, bh + tail + dy);
      g.lineTo(w / 2 + 22 + dx, bh + 2 + dy);
    };
    g.fillStyle = "rgba(0,0,0,.13)";
    g.beginPath(); bubble(0, 6); g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath(); bubble(0, 0); g.fill();
    g.lineWidth = 6;
    g.strokeStyle = color;
    g.beginPath(); roundRect(g, 6, 6, w - 12, bh, 36); g.stroke();
    g.fillStyle = "#4a3346";
    g.font = `800 ${fontSize}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    lines.forEach((l, i) => g.fillText(l, w / 2, 6 + padY + lineH * (i + 0.5) + 2));
  });
  return { tex, w, h };
}

const says = [];
function sayKid(k, text) {
  if (k.leaving || k.state === "queued") return;
  const old = says.findIndex((x) => x.k === k);
  if (old >= 0) dropSay(old);
  const { tex, w, h } = sayTexture(text, SHIRTS[k.student.look.shirt] || "#f0cd5a");
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.center.set(0.5, 0);
  sp.renderOrder = 14;
  const PX = 0.0036;
  scene.add(sp);
  says.push({ k, sp, t: 0, life: Math.min(11, 5 + Array.from(text).length * 0.08), sw: w * PX, sh: h * PX });
}

function dropSay(i) {
  const x = says[i];
  scene.remove(x.sp);
  x.sp.material.map.dispose();
  x.sp.material.dispose();
  says.splice(i, 1);
}

function updateSays(dt) {
  for (let i = says.length - 1; i >= 0; i--) {
    const x = says[i];
    x.t += dt;
    if (x.t >= x.life || x.k.leaving || !kids.has(x.k.id)) {
      dropSay(i);
      continue;
    }
    const p = x.k.root.position;
    // 举手时泡泡让开一点，不挡住 🙋
    x.sp.position.set(p.x, 2.78 + (x.k.handW || 0) * 0.32 + Math.sin(clockT * 2 + x.k.phase) * 0.03, p.z);
    const pop = Math.min(1, x.t * 5);
    const s = pop < 1 ? 0.4 + pop * 0.7 : 1;
    x.sp.scale.set(x.sw * s, x.sh * s, 1);
    x.sp.material.opacity = Math.min(1, (x.life - x.t) / 0.6);
  }
}

const GESTURE_TIME = { wave: 1.8, jump: 1.1, dance: 1.6, cheer: 2.4 };

function reactKid(k, kind) {
  // 还在门外排队时位置还没定，不冒表情；走路中只冒表情，坐好才做动作
  if (k.leaving || k.state === "queued") return;
  floatEmoji(k, REACTION_EMOJI[kind] || "✨");
  if (GESTURE_TIME[kind] && k.state === "seated") k.gesture = { kind, t: 0 };
}

function setHand(k, up) {
  k.student.hand = up;
  if (up && !k.leaving && k.state !== "queued") floatEmoji(k, "🙋");
}

function resetArms(k) {
  k.gesture = null;
  k.armL.rotation.z = -0.18;
  k.armR.rotation.z = 0.18;
  k.head.rotation.z = 0;
  k.root.rotation.y = 0;
  k.root.position.y = 0;
}

function updateBubble(k, dt) {
  const want = k.student.hand && !k.leaving ? 1 : 0;
  k.handW += (want - k.handW) * Math.min(1, dt * 6);
  const s = k.handW < 0.01 ? 0.001 : k.handW * (0.62 + Math.sin(clockT * 4 + k.phase) * 0.04);
  k.bubble.scale.setScalar(s);
  k.bubble.position.y = 1.95 + Math.sin(clockT * 2.5 + k.phase) * 0.05;
}

const lerp = THREE.MathUtils.lerp;
function animateGesture(k, dt) {
  // 坐着的基本姿势
  let lx = 1.05, lz = -0.18, rx = 1.05, rz = 0.18, y = 0, spin = 0;
  // 举手（可以一直举着）
  const hw = k.handW;
  rx = lerp(rx, 0.05, hw);
  rz = lerp(rz, 2.2 + Math.sin(clockT * 3 + k.phase) * 0.1, hw);

  const g = k.gesture;
  if (g) {
    g.t += dt;
    const dur = GESTURE_TIME[g.kind];
    const w = Math.max(0, Math.min(1, g.t / 0.15, (dur - g.t) / 0.25));
    const t = g.t;
    if (g.kind === "wave") {
      rx = lerp(rx, 0.1, w);
      rz = lerp(rz, 2.05 + Math.sin(t * 14) * 0.4, w);
    } else if (g.kind === "jump" || g.kind === "cheer") {
      const hop = Math.abs(Math.sin((t / (g.kind === "cheer" ? 0.6 : 0.55)) * Math.PI));
      y = hop * 0.45 * w;
      lx = lerp(lx, 0.1, w); lz = lerp(lz, -2.5 - hop * 0.3, w);
      rx = lerp(rx, 0.1, w); rz = lerp(rz, 2.5 + hop * 0.3, w);
    } else if (g.kind === "dance") {
      const e = Math.min(1, t / dur);
      spin = (e * e * (3 - 2 * e)) * Math.PI * 2;
      y = Math.abs(Math.sin(t * 8)) * 0.12 * w;
      lx = lerp(lx, 0.2, w); lz = lerp(lz, -1.8 + Math.sin(t * 10) * 0.5, w);
      rx = lerp(rx, 0.2, w); rz = lerp(rz, 1.8 + Math.sin(t * 10 + 1) * 0.5, w);
      k.head.rotation.z = Math.sin(t * 9) * 0.2;
    }
    if (g.t >= dur) k.gesture = null;
  }
  k.armL.rotation.x = lx; k.armL.rotation.z = lz;
  k.armR.rotation.x = rx; k.armR.rotation.z = rz;
  k.root.position.y = y;
  k.root.rotation.y = spin;
}

// ---------- 随机抽人 ----------
let spotlight = null;
let lastPicked = null;

function pickRandom() {
  if (spotlight) return closeSpotlight();
  const pool = [...kids.values()].filter((k) => k.state === "seated" && !k.leaving);
  if (!pool.length) return toast(t("scr.noPick"), "info");
  let k = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1 && k === lastPicked) k = pool.find((x) => x !== lastPicked);
  lastPicked = k;
  spotlight = { k, t: 0, revealed: false, names: pool.map((x) => x.student.name) };
  $("spot").hidden = false;
  $("spot").classList.remove("revealed");
  $("spot-title").textContent = t("scr.picking");
}

function updateSpotlight(dt) {
  if (!spotlight) return;
  spotlight.t += dt;
  const sp = spotlight;
  if (!sp.revealed) {
    // 名字快速闪过，越来越慢
    sp.tick = (sp.tick || 0) - dt;
    if (sp.tick <= 0) {
      $("spot-name").textContent = sp.names[Math.floor(Math.random() * sp.names.length)];
      sp.tick = 0.05 + sp.t * 0.08;
    }
    if (sp.t > 1.6) {
      sp.revealed = true;
      $("spot-title").textContent = t("scr.picked");
      $("spot-name").textContent = sp.k.student.name;
      $("spot").classList.add("revealed");
      sp.k.gesture = { kind: "cheer", t: 0 };
      floatEmoji(sp.k, "🎉");
      setTimeout(() => sp === spotlight && floatEmoji(sp.k, "⭐"), 400);
      chime();
    }
  }
}

function closeSpotlight() {
  spotlight = null;
  $("spot").hidden = true;
}

const spotCam = { w: 0, pos: new THREE.Vector3(), target: new THREE.Vector3() };
const SPOT_DIR = new THREE.Vector3(0, 0.9, -0.44).normalize();

// ---------- 声音（要老师按一下才能开） ----------
let audioCtx = null;
let soundOn = false;
function chime() {
  if (!soundOn || !audioCtx) return;
  const now = audioCtx.currentTime;
  [880, 1318.5].forEach((f, i) => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0, now + i * 0.12);
    g.gain.linearRampToValueAtTime(0.18, now + i * 0.12 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.5);
    o.connect(g).connect(audioCtx.destination);
    o.start(now + i * 0.12);
    o.stop(now + i * 0.12 + 0.55);
  });
}

// ---------- 主循环 ----------
const clock = new THREE.Clock();
function resize() {
  // 聊天栏打开时画布会变窄（CSS 控制），课室跟着缩到左边那块
  const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (layout.W) fitCamera();
}
window.addEventListener("resize", resize);

function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  clockT += dt;

  if (spawnQueue.length && clockT - lastSpawnAt > (spawnQueue.length > 4 ? 0.55 : 0.95)) {
    startWalk(spawnQueue.shift());
    lastSpawnAt = clockT;
  }

  watchTarget = null;
  for (const k of kids.values()) {
    if (k.state === "walk" || (k.state === "roam" && k.vel && Math.hypot(k.vel.x, k.vel.z) > 0.4)) {
      watchTarget = k.root.position;
      break;
    }
  }
  for (const k of [...kids.values()]) updateKid(k, dt);
  updateFloaters(dt);
  updateSays(dt);
  if (drawerOpen && Math.floor(clockT * 2) !== Math.floor((clockT - dt) * 2)) {
    $("btn-all-home").hidden = ![...kids.values()].some((k) => !k.leaving && (k.state === "roam" || k.state === "rise"));
  }
  updateSpotlight(dt);
  if (spotlight && (spotlight.k.leaving || !kids.has(spotlight.k.id))) closeSpotlight();

  if (door) {
    const want = clockT < door.openUntil ? -1.35 : 0;
    door.angle += (want - door.angle) * Math.min(1, dt * 5);
    door.hinge.rotation.y = -door.angle;
  }

  camera.position.set(camBase.x + Math.sin(clockT * 0.15) * 0.35, camBase.y + Math.sin(clockT * 0.21) * 0.12, camBase.z);
  // 抽中时镜头推近那个人
  spotCam.w += ((spotlight?.revealed ? 1 : 0) - spotCam.w) * Math.min(1, dt * 2.5);
  if (spotCam.w > 0.001 && (spotlight || lastPicked)) {
    const k = spotlight ? spotlight.k : lastPicked;
    // 从高一点往下看，前排的头才不会挡住
    spotCam.target.set(k.root.position.x, 1.3, k.root.position.z - 0.2);
    spotCam.pos.copy(spotCam.target).addScaledVector(SPOT_DIR, 6.2);
    camera.position.lerp(spotCam.pos, spotCam.w);
    camera.lookAt(new THREE.Vector3().lerpVectors(camTarget, spotCam.target, spotCam.w));
  } else camera.lookAt(camTarget);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------- 画面上的文字 ----------
let classInfo = null;

function renderCount() {
  const n = [...kids.values()].filter((k) => !k.leaving).length;
  const el = $("count");
  el.textContent = n;
  el.classList.remove("bump");
  void el.offsetWidth;
  el.classList.add("bump");
  $("capacity").textContent = classInfo.capacity;
  renderHands();
  if (drawerOpen) renderList();
  renderBoard();
}

function toast(name, kind = "arrive") {
  const el = document.createElement("div");
  el.className = "toast " + kind;
  if (kind === "info") el.textContent = name;
  else el.innerHTML = kind === "arrive"
    ? `<span class="wave">👋</span> ${t("scr.toastArrive", { name: escapeHtml(name) })}`
    : t(kind === "update" ? "scr.toastUpdate" : "scr.toastLeave", { name: escapeHtml(name) });
  $("toasts").prepend(el);
  setTimeout(() => el.classList.add("out"), 4200);
  setTimeout(() => el.remove(), 4800);
  while ($("toasts").children.length > 5) $("toasts").lastChild.remove();
}

let drawerOpen = false;
function renderList() {
  const list = [...kids.values()].filter((k) => !k.leaving).map((k) => k.student).sort((a, b) => a.at - b.at);
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  $("list").innerHTML = list.length
    ? list.map((s, i) => {
        const { row, col } = seatLabel(s.seat, classInfo.capacity);
        const hand = s.hand ? (adminKey ? `<button class="down" data-id="${escapeHtml(s.id)}" title="${t("scr.downTitle")}">${t("scr.down")}</button>` : `<span class="hand-tag">🙋</span>`) : "";
        const meta = t("scr.rowMeta", { row, col, time: time.format(s.at) });
        const pts = `<span class="pts-chip${(s.points || 0) < 0 ? " neg" : ""}">★ ${s.points || 0}</span>`;
        const id = escapeHtml(s.id);
        const acts = adminKey
          ? `<div class="acts"><button class="pt" data-id="${id}" data-d="-1" aria-label="${escapeHtml(t("pts.minusLabel", { name: s.name }))}">−1</button><button class="pt plus" data-id="${id}" data-d="1" aria-label="${escapeHtml(t("pts.plusLabel", { name: s.name }))}">+1</button><button class="rm" data-id="${id}" title="${t("scr.rm")}" aria-label="${escapeHtml(t("scr.rmLabel", { name: s.name }))}">${icon("x")}</button></div>`
          : "";
        return `<li class="${s.hand ? "raised" : ""}"><span class="no">${i + 1}</span><span class="nm">${escapeHtml(s.name)} ${pts} ${hand}</span><span class="meta">${meta}</span>${acts}</li>`;
      }).join("")
    : `<li class="empty">${t("scr.empty")}</li>`;
}

function renderHands() {
  const n = [...kids.values()].filter((k) => k.student.hand && !k.leaving).length;
  $("hands").hidden = n === 0;
  $("hands").innerHTML = "🙋 " + escapeHtml(t(n === 1 ? "scr.hands1" : "scr.hands", { n })).replace(String(n), `<b>${n}</b>`);
  $("btn-all-down").hidden = n === 0;
}

async function api(path, opts = {}) {
  const res = await fetch(`/api/class/${code}${path}`, {
    ...opts,
    headers: { "content-type": "application/json", ...(adminKey ? { "x-admin-key": adminKey } : {}), ...(opts.headers || {}) },
  });
  return res;
}

function setupUi() {
  $("class-name").textContent = classInfo.name;
  applyLang(classInfo.lang, true);
  $("code").textContent = code;
  const joinUrl = `${location.origin}/j/${code}`;
  $("join-url").textContent = `${location.host}/j/${code}`;
  QRCode.toCanvas($("qr"), joinUrl, { width: 440, margin: 1, color: { dark: "#3e2a45", light: "#ffffff" } });

  $("btn-sound").onclick = () => {
    soundOn = !soundOn;
    if (soundOn && !audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
    $("btn-sound").classList.toggle("on", soundOn);
    $("btn-sound").setAttribute("aria-pressed", String(soundOn));
    renderSoundLabel();
    if (soundOn) chime();
  };
  $("btn-full").onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  };
  $("btn-qr").onclick = () => document.body.classList.toggle("qr-big");
  $("btn-list").onclick = () => {
    drawerOpen = !drawerOpen;
    $("drawer").classList.toggle("open", drawerOpen);
    $("btn-list").setAttribute("aria-expanded", String(drawerOpen));
    if (drawerOpen) renderList();
  };
  $("drawer-close").onclick = () => $("btn-list").click();

  if (adminKey) {
    api("/admin").then((r) => {
      if (!r.ok) {
        adminKey = null;
        localStorage.removeItem("roll-admin-" + code);
        document.body.classList.remove("is-admin");
        return;
      }
      document.body.classList.add("is-admin");
    });
    document.body.classList.add("is-admin");
  }
  $("btn-csv").onclick = async () => {
    const r = await api("/export.csv");
    if (!r.ok) return alert(t("scr.csvFail"));
    const blob = await r.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const d = new Date().toISOString().slice(0, 10);
    a.download = t("scr.csvName", { name: classInfo.name, date: d }).replace(/[\\/:*?"<>|]/g, "_");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $("btn-link").onclick = async () => {
    const link = `${location.origin}/s/${code}#k=${adminKey}`;
    try {
      await navigator.clipboard.writeText(link);
      alert(t("scr.linkCopied"));
    } catch {
      prompt(t("scr.linkPrompt"), link);
    }
  };
  $("list").onclick = async (e) => {
    const pt = e.target.closest(".pt");
    if (pt) return givePoints(pt.dataset.id, Number(pt.dataset.d));
    const d = e.target.closest(".down");
    if (d) {
      const r = await api("/hand-down", { method: "POST", body: JSON.stringify({ id: d.dataset.id }) });
      if (!r.ok) alert(t("scr.tryAgain"));
      return;
    }
    const b = e.target.closest(".rm");
    if (!b) return;
    const k = kids.get(b.dataset.id);
    if (!k || !confirm(t("scr.rmConfirm", { name: k.student.name }))) return;
    const r = await api("/remove", { method: "POST", body: JSON.stringify({ id: b.dataset.id }) });
    if (!r.ok) alert(t("scr.rmFail"));
  };
  $("hands").onclick = () => !drawerOpen && $("btn-list").click();
  $("btn-all-down").onclick = async () => {
    const r = await api("/hand-down", { method: "POST", body: "{}" });
    if (!r.ok) alert(t("scr.tryAgain"));
  };
  $("btn-delete").onclick = async () => {
    if (!confirm(t("scr.delConfirm", { name: classInfo.name }))) return;
    const r = await api("", { method: "DELETE" });
    if (!r.ok) return alert(t("scr.delFail"));
    try {
      const list = JSON.parse(localStorage.getItem("roll-recent")) || [];
      localStorage.setItem("roll-recent", JSON.stringify(list.filter((c) => c.code !== code)));
    } catch {}
    localStorage.removeItem("roll-admin-" + code);
    classClosed = true;
    showFatal(t("scr.ended"));
  };
  $("btn-pick").onclick = pickRandom;
  $("btn-all-home").onclick = allHome;
  $("btn-lang").onclick = async () => {
    const next = getLang() === "en" ? "zh" : "en";
    const r = await api("/lang", { method: "POST", body: JSON.stringify({ lang: next }) }).catch(() => null);
    if (!r || !r.ok) return alert(t("scr.langFail"));
    applyLang(next);
  };
  initTimer(code, () => {
    // 时间到：坐好的小人一起欢呼
    for (const k of kids.values()) {
      if (k.leaving || k.state !== "seated") continue;
      k.gesture = { kind: "cheer", t: Math.random() * -0.4 };
      floatEmoji(k, "⏰");
    }
  });
  $("spot").onclick = closeSpotlight;
  window.addEventListener("keydown", (e) => {
    if (e.target.closest?.("input, textarea")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      if (popKid) closePop();
      else if (spotlight) closeSpotlight();
      else timerEscape();
    } else if (e.key === "p" || e.key === "P") pickRandom();
    else if (e.key === "t" || e.key === "T") toggleTimerPanel();
    else if (e.key === "c" || e.key === "C") setChatOpen(!chatOpen);
    else if (e.key === "h" || e.key === "H") allHome();
    else if (e.key === "l" || e.key === "L") setBoardOpen(!boardOpen);
  });
  setupChat();
  setupPoints();
}

// ---------- 积分 ----------
const BOARD_KEY = "roll-board-open";
let boardOpen = false;

async function givePoints(id, delta) {
  if (!adminKey) return;
  const r = await api("/points", { method: "POST", body: JSON.stringify({ id, delta }) }).catch(() => null);
  if (!r || !r.ok) return alert(t("scr.tryAgain"));
  // 画面上的变化等实时连线的「points」讯息来做，所有大屏幕都一样
}

function coin() {
  if (!soundOn || !audioCtx) return;
  const now = audioCtx.currentTime;
  [988, 1319].forEach((f, i) => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "square";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, now + i * 0.08);
    g.gain.exponentialRampToValueAtTime(0.05, now + i * 0.08 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.25);
    o.connect(g).connect(audioCtx.destination);
    o.start(now + i * 0.08);
    o.stop(now + i * 0.08 + 0.3);
  });
}

function onPoints(msg) {
  for (const c of msg.changes || []) {
    const k = kids.get(c.id);
    if (!k || k.leaving) continue;
    k.setPoints(c.points);
    if (!msg.delta || k.state === "queued") continue;
    floatPoints(k, msg.delta);
    if (msg.delta > 0 && !msg.all && k.state === "seated") k.gesture = { kind: "cheer", t: 0 };
  }
  if (msg.delta) coin();
  if (msg.delta && localStorage.getItem(BOARD_KEY) === null) setBoardOpen(true, false); // 第一次有人得分就自动打开积分榜
  renderBoard();
  renderPop();
  if (drawerOpen) renderList();
}

function renderBoard() {
  if (!boardOpen) return;
  const list = [...kids.values()].filter((k) => !k.leaving).map((k) => k.student)
    .sort((a, b) => (b.points || 0) - (a.points || 0) || a.at - b.at);
  const top = list.filter((s) => (s.points || 0) !== 0).slice(0, 8);
  const medal = ["🥇", "🥈", "🥉"];
  let rank = 0, prev = null;
  $("board-list").innerHTML = top.length
    ? top.map((s, i) => {
        if (s.points !== prev) rank = i + 1;
        prev = s.points;
        return `<li><span class="rk">${medal[rank - 1] || rank}</span><span class="bn">${escapeHtml(s.name)}</span><b class="${s.points < 0 ? "neg" : ""}">${s.points}</b></li>`;
      }).join("")
    : `<li class="b-empty">${escapeHtml(t(adminKey ? "pts.emptyAdmin" : "pts.empty"))}</li>`;
}

function setBoardOpen(open, remember = true) {
  boardOpen = open;
  $("board").hidden = !open;
  $("btn-board").classList.toggle("on", open);
  $("btn-board").setAttribute("aria-expanded", String(open));
  if (remember) localStorage.setItem(BOARD_KEY, open ? "1" : "0");
  renderBoard();
}

// 老师在大屏幕上点一个小人：弹出加减分的小卡片
let popKid = null;
const raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

function kidAt(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  _ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(_ndc, camera);
  const roots = [...kids.values()].filter((k) => !k.leaving && k.root.visible).map((k) => k.root);
  for (const hit of raycaster.intersectObjects(roots, true)) {
    let o = hit.object;
    while (o && !o.userData.kid) o = o.parent;
    if (o) return o.userData.kid;
  }
  return null;
}

function renderPop() {
  if (!popKid) return;
  if (popKid.leaving || !kids.has(popKid.id)) return closePop();
  $("pp-name").textContent = popKid.student.name;
  $("pp-pts").textContent = "★ " + (popKid.student.points || 0);
}

function openPop(k, x, y) {
  popKid = k;
  const el = $("pp");
  el.hidden = false;
  renderPop();
  const w = el.offsetWidth, h = el.offsetHeight;
  // 放在小人脚下，才看得到名牌和飘起来的分数；下面没位置就放头上
  const r = canvas.getBoundingClientRect();
  const toScreen = (yy) => {
    _proj.set(k.root.position.x, yy, k.root.position.z).project(camera);
    return { x: r.left + ((_proj.x + 1) / 2) * r.width, y: r.top + ((1 - _proj.y) / 2) * r.height };
  };
  const feet = toScreen(-0.1);
  let top = feet.y + 10;
  if (top + h > innerHeight - 8) top = toScreen(4.6).y - h - 10;
  el.style.left = Math.max(8, Math.min(innerWidth - w - 8, feet.x - w / 2)) + "px";
  el.style.top = Math.max(8, Math.min(innerHeight - h - 8, top)) + "px";
  el.querySelector("button[data-d]")?.focus({ preventScroll: true });
}

function closePop() {
  popKid = null;
  $("pp").hidden = true;
}

function setupPoints() {
  $("btn-board").onclick = () => setBoardOpen(!boardOpen);
  $("board-close").onclick = () => setBoardOpen(false);
  $("board-all").onclick = () => givePoints("all", 1);
  $("board-reset").onclick = async () => {
    if (!confirm(t("pts.resetConfirm"))) return;
    const r = await api("/points-reset", { method: "POST", body: "{}" }).catch(() => null);
    if (!r || !r.ok) alert(t("scr.tryAgain"));
  };
  $("pp").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-d]");
    if (b && popKid) givePoints(popKid.id, Number(b.dataset.d));
  });
  $("pp-close").onclick = closePop;
  // 只有老师的大屏幕能点小人给分
  if (adminKey) {
    canvas.addEventListener("click", (e) => {
      const k = kidAt(e.clientX, e.clientY);
      if (k) openPop(k, e.clientX, e.clientY);
      else closePop();
    });
    let hoverQueued = false, lastMove = null;
    canvas.addEventListener("pointermove", (e) => {
      lastMove = e;
      if (hoverQueued) return;
      hoverQueued = true;
      requestAnimationFrame(() => {
        hoverQueued = false;
        canvas.style.cursor = adminKey && kidAt(lastMove.clientX, lastMove.clientY) ? "pointer" : "";
      });
    });
  }
  $("spot-pts").addEventListener("click", (e) => {
    e.stopPropagation(); // 不要顺便关掉抽人卡
    const b = e.target.closest("button[data-d]");
    if (!b || !spotlight?.revealed) return;
    const k = spotlight.k;
    givePoints(k.id, Number(b.dataset.d));
    setTimeout(() => spotlight?.k === k && closeSpotlight(), 1200);
  });
  const saved = localStorage.getItem(BOARD_KEY);
  setBoardOpen(saved === "1" || (saved === null && [...kids.values()].some((k) => k.student.points)), false);
}

// ---------- 课室聊天 ----------
let chatMsgs = [];
let chatOn = true;
let chatOpen = false;
let unread = 0;
const CHAT_OPEN_KEY = "roll-chat-open";

function drawChat(forceBottom) {
  if (chatOpen) renderMessages($("chat-list"), chatMsgs, { admin: Boolean(adminKey), forceBottom });
}

function renderBadge() {
  $("chat-badge").hidden = unread === 0;
  $("chat-badge").textContent = unread > 99 ? "99+" : String(unread);
}

function renderChatMode() {
  $("chat-off").hidden = chatOn;
  const b = $("chat-mode");
  const label = t(chatOn ? "chat.pause" : "chat.resume");
  b.title = label;
  b.setAttribute("aria-label", label);
  b.setAttribute("aria-pressed", String(!chatOn));
  b.classList.toggle("is-off", !chatOn);
}

function setChatOpen(open, remember = true) {
  chatOpen = open;
  $("chat-panel").hidden = !open;
  document.body.classList.toggle("chat-open", open);
  $("btn-chat").setAttribute("aria-expanded", String(open));
  $("btn-chat").classList.toggle("on", open);
  if (remember) localStorage.setItem(CHAT_OPEN_KEY, open ? "1" : "0");
  if (open) {
    unread = 0;
    renderBadge();
    drawChat(true);
  }
  resize();
}

async function loadChat() {
  const r = await api("/chat").catch(() => null);
  if (!r || !r.ok) return;
  const data = await r.json().catch(() => null);
  if (!data) return;
  chatMsgs = data.messages || [];
  chatOn = data.on !== false;
  renderChatMode();
  drawChat();
}

function onChat(m, live) {
  if (chatMsgs.some((x) => x.id === m.id)) return;
  chatMsgs.push(m);
  if (chatMsgs.length > 100) chatMsgs = chatMsgs.slice(-100);
  if (!live) return;
  if (m.from === "teacher") {
    if (!chatOpen) toast(t("chat.fromTeacher", { text: m.text }), "info");
  } else {
    const k = kids.get(m.from);
    if (k) sayKid(k, m.text);
    if (soundOn) pop();
  }
  if (chatOpen) drawChat(m.from === "teacher");
  else {
    unread++;
    renderBadge();
  }
}

// 「啵」一声：有新讯息
function pop() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(520, now);
  o.frequency.exponentialRampToValueAtTime(980, now + 0.09);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
  o.connect(g).connect(audioCtx.destination);
  o.start(now);
  o.stop(now + 0.25);
}

function setupChat() {
  $("btn-chat").onclick = () => setChatOpen(!chatOpen);
  $("chat-close").onclick = () => setChatOpen(false);
  $("chat-mode").onclick = async () => {
    const r = await api("/chat-mode", { method: "POST", body: JSON.stringify({ on: !chatOn }) }).catch(() => null);
    if (!r || !r.ok) return alert(t("scr.tryAgain"));
    chatOn = (await r.json()).on;
    renderChatMode();
  };
  $("chat-clear").onclick = async () => {
    if (!chatMsgs.length || !confirm(t("chat.clearConfirm"))) return;
    const r = await api("/chat-clear", { method: "POST", body: "{}" }).catch(() => null);
    if (!r || !r.ok) return alert(t("scr.tryAgain"));
    chatMsgs = [];
    drawChat();
  };
  $("chat-list").onclick = async (e) => {
    const b = e.target.closest(".cm-del");
    if (!b) return;
    const r = await api("/chat-del", { method: "POST", body: JSON.stringify({ id: b.dataset.id }) }).catch(() => null);
    if (!r || (!r.ok && r.status !== 404)) return alert(t("scr.tryAgain"));
    chatMsgs = chatMsgs.filter((m) => m.id !== b.dataset.id);
    drawChat();
  };
  $("chat-form").onsubmit = async (e) => {
    e.preventDefault();
    const input = $("chat-input");
    const text = input.value.trim();
    if (!text) return;
    $("chat-send").disabled = true;
    try {
      const r = await api("/chat", { method: "POST", body: JSON.stringify({ text }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(serverMsg(data.error) || t("chat.fail"));
      input.value = "";
      onChat(data.msg, true);
    } catch (err) {
      alert(err instanceof TypeError ? t("netRetry") : err.message);
    } finally {
      $("chat-send").disabled = false;
      input.focus();
    }
  };
  chatOn = classInfo.chat !== false;
  renderChatMode();
  // 大屏幕默认打开聊天栏（手机直放太窄就不开）；老师关过就记住
  const saved = localStorage.getItem(CHAT_OPEN_KEY);
  setChatOpen(saved ? saved === "1" : window.innerWidth > 760, false);
  loadChat();
}

// ---------- 实时连线 ----------
let ws = null;
let classClosed = false;
let retry = 0;
let pingTimer = null;

let liveOk = null;
function setLive(ok) {
  $("live").classList.toggle("off", !ok);
  $("chat-live").classList.toggle("off", !ok);
  liveOk = ok;
  $("live-text").textContent = t(ok ? "scr.live" : "scr.reconnecting");
}

function handle(msg) {
  if (msg.type === "arrive") {
    if (kids.has(msg.student.id)) return;
    addKid(msg.student, true);
    toast(msg.student.name);
    renderCount();
  } else if (msg.type === "update") {
    const k = kids.get(msg.student.id);
    if (!k) return addKid(msg.student, true);
    if (k.leaving) return;
    k.rebuild(msg.student);
    if (k.state === "seated") placeSeated(k);
    toast(msg.student.name, "update");
    if (drawerOpen) renderList();
  } else if (msg.type === "leave") {
    const k = kids.get(msg.id);
    if (!k) return;
    toast(k.student.name, "leave");
    removeKid(msg.id);
    renderCount();
  } else if (msg.type === "react") {
    const k = kids.get(msg.id);
    if (k) reactKid(k, msg.kind);
  } else if (msg.type === "hand") {
    const k = kids.get(msg.id);
    if (k) setHand(k, msg.up);
    renderHands();
    if (drawerOpen) renderList();
  } else if (msg.type === "closed") {
    classClosed = true;
    showFatal(t(msg.reason === "deleted" ? "scr.ended" : "scr.expired"));
  } else if (msg.type === "lang") {
    applyLang(msg.lang);
  } else if (msg.type === "points") {
    onPoints(msg);
  } else if (msg.type === "mv") {
    roamInput(kids.get(msg.id), msg.x, msg.y);
  } else if (msg.type === "home") {
    goHome(kids.get(msg.id));
  } else if (msg.type === "chat") {
    onChat(msg.msg, true);
  } else if (msg.type === "chat-del") {
    chatMsgs = chatMsgs.filter((m) => m.id !== msg.id);
    drawChat();
  } else if (msg.type === "chat-clear") {
    chatMsgs = [];
    drawChat();
  } else if (msg.type === "chat-mode") {
    chatOn = msg.on;
    renderChatMode();
  }
}

async function resync(animateNew) {
  const r = await api("");
  if (!r.ok) return;
  const state = await r.json();
  if (state.lang) applyLang(state.lang);
  const ids = new Set(state.students.map((s) => s.id));
  for (const s of state.students) {
    const k = kids.get(s.id);
    if (!k) {
      addKid(s, animateNew);
      if (animateNew) toast(s.name);
    } else if (!k.leaving && (k.student.name !== s.name || JSON.stringify(k.student.look) !== JSON.stringify(s.look))) {
      k.rebuild(s);
      if (k.state === "seated") placeSeated(k);
    } else if (!k.leaving) k.student.hand = s.hand;
    if (k && !k.leaving) k.setPoints(s.points || 0);
  }
  renderBoard();
  renderHands();
  for (const [id, k] of kids) if (!ids.has(id) && !k.leaving && !k.demo) removeKid(id);
  renderCount();
}

function connect() {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  ws = new WebSocket(`${proto}://${location.host}/api/class/${code}/ws`);
  const sock = ws;
  let lastMsgAt = Date.now();
  sock.onopen = () => {
    retry = 0;
    lastMsgAt = Date.now();
    setLive(true);
    resync(true); // 补上连线之前/断线期间漏掉的签到和改名
    loadChat();
    clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (sock.readyState !== 1) return;
      // 电脑睡眠或 Wi-Fi 静默断线时 onclose 可能很久才来，自己判断
      if (Date.now() - lastMsgAt > 60000) return sock.close();
      sock.send("ping");
    }, 20000);
  };
  sock.onmessage = (e) => {
    lastMsgAt = Date.now();
    if (e.data === "pong") return;
    try { handle(JSON.parse(e.data)); } catch {}
  };
  sock.onclose = async () => {
    if (sock !== ws) return;
    setLive(false);
    clearInterval(pingTimer);
    if (classClosed) return;
    retry++;
    // 连不上好几次：看看是不是课室已经被删了
    if (retry >= 3) {
      const r = await api("").catch(() => null);
      if (r && r.status === 404) {
        classClosed = true;
        return showFatal(t("scr.ended"));
      }
    }
    setTimeout(connect, Math.min(1000 * 2 ** retry, 15000));
  };
}

// ---------- 语言：每个课室一个，老师可以在大屏幕切换 ----------
function renderSoundLabel() {
  const label = t(soundOn ? "scr.soundOff" : "scr.soundOn");
  $("btn-sound").title = label;
  $("btn-sound").setAttribute("aria-label", label);
}

function applyLang(l, force) {
  if (!force && l === getLang()) return;
  setLang(l);
  if (classInfo) {
    classInfo.lang = getLang();
    document.title = t("scr.title", { name: classInfo.name });
  }
  $("date").textContent = new Intl.DateTimeFormat(dateLocale(), { month: "long", day: "numeric", weekday: "long" }).format(new Date());
  if (liveOk !== null) setLive(liveOk);
  if (roomLang && roomLang !== getLang()) buildRoom(classInfo.name);
  renderSoundLabel();
  renderHands();
  if (drawerOpen) renderList();
  refreshTimer();
  renderChatMode();
  drawChat();
  renderBoard();
}

function showFatal(text) {
  $("fatal").hidden = false;
  $("fatal").querySelector("p").textContent = text;
}

// 试玩：网址加 ?demo=12，只在这台电脑画面上模拟，不写进名单
function runDemo(n) {
  const names = ["小明", "Aisyah", "陈美玲", "Darren", "Wei Jie", "Priya", "李佳欣", "Hafiz", "Mei Ling", "Jason Tan", "雅婷", "Kumar", "Siti", "Ah Boy", "Chloe", "子轩", "Farah", "Ethan", "欣怡", "Ravi"];
  const used = new Set([...kids.values()].map((k) => k.student.seat));
  let seat = 0, i = 0;
  const timer = setInterval(() => {
    if (i >= n) return clearInterval(timer);
    while (used.has(seat)) seat++;
    used.add(seat);
    const s = { id: "demo" + i, name: names[i % names.length], seat, look: randomLook(), at: Date.now() };
    addKid(s, true);
    kids.get(s.id).demo = true;
    toast(s.name);
    renderCount();
    i++;
  }, 700);
}

async function main() {
  if (!code) return showFatal(t("scr.badUrl"));
  let r;
  try {
    r = await api("");
  } catch {
    r = null;
  }
  if (!r || (!r.ok && r.status !== 404)) {
    showFatal(t("scr.netFail"));
    return setTimeout(() => location.reload(), 3000);
  }
  if (!r.ok) return showFatal(t("scr.notFound"));
  classInfo = await r.json();
  setCols(classInfo.capacity);
  const maxSeat = classInfo.students.reduce((m, s) => Math.max(m, s.seat), -1);
  ROWS = Math.max(Math.ceil(classInfo.capacity / COLS), Math.floor(maxSeat / COLS) + 1, 3);
  resize();
  setLang(classInfo.lang);
  buildRoom(classInfo.name);
  for (const s of classInfo.students) addKid(s, false);
  setupUi();
  renderCount();
  connect();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && ws && ws.readyState === 1) resync(true);
  });
  frame();
  const demo = Number.parseInt(params.get("demo"), 10);
  if (demo > 0) setTimeout(() => runDemo(Math.min(demo, 60)), 800);
}

main();
