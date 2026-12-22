// 3D表示（Three.js）。ゲームの動きは game.js の2Dの座標のまま。ここは見た目だけを受け持つ。
// ゲームの (x, y) → 3D の (x*K, 0, y*K)。カメラは自分のキャラの後ろ斜め上から、+x（敵の陣地のほう）を見る。
import * as THREE from "./vendor/three.module.min.js";

const K = 0.05;            // ゲームの1px → 3Dの長さ
const CAM_BACK = 10;       // カメラ：キャラからの後ろの距離
const CAM_UP = 8;          // カメラ：高さ
const CAM_AHEAD = 7;       // カメラ：見る位置（キャラの前）

let renderer = null, scene, camera, C = null;
const units = new Map();   // ユニット → 人形
const effects = new Map(); // 効果 → メッシュ
let bullets = [], points = [], preview = null;
const v3 = new THREE.Vector3();
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();

function mat(color, extra) { return new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {})); }
function textSprite(text, color, size) {
  const cv = document.createElement("canvas"); cv.width = 128; cv.height = 128;
  const g = cv.getContext("2d");
  g.fillStyle = "#0b1424cc"; g.strokeStyle = color; g.lineWidth = 8;
  // 六角形の目印（オリジナルの形）
  g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; g.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); } g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#fff"; g.font = "900 64px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 64, 68);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true }));
  sp.scale.set(size, size, 1); sp.renderOrder = 10;
  return sp;
}
function floorTexture() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 256;
  const g = cv.getContext("2d");
  g.fillStyle = "#2b3d52"; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "#30455c"; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128);
  g.strokeStyle = "#ffffff18"; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- 準備 ----------
function init(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  scene = new THREE.Scene();
  scene.background = new THREE.Color("#9fc3e6");
  scene.fog = new THREE.Fog("#9fc3e6", 45, 110);
  camera = new THREE.PerspectiveCamera(55, 1, 0.1, 300);
  scene.add(new THREE.HemisphereLight("#ffffff", "#40506a", 1.6));
  const sun = new THREE.DirectionalLight("#ffffff", 1.4); sun.position.set(-30, 50, 20); scene.add(sun);
  return true;
}

// バトルごとにステージを作り直す
function build(B, consts) {
  C = consts;
  // 前のバトルのものを消す
  for (let i = scene.children.length - 1; i >= 0; i--) { const o = scene.children[i]; if (!o.isLight) scene.remove(o); }
  units.clear(); effects.clear(); bullets = []; points = []; preview = null;
  const W = C.W * K, H = C.H * K;
  // 床
  const ft = floorTexture(); ft.repeat.set(C.W / 100, C.H / 100);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat("#ffffff", { map: ft }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(W / 2, 0, H / 2); scene.add(floor);
  // 外の地面
  const out = new THREE.Mesh(new THREE.PlaneGeometry(W * 4, H * 6), mat("#6f8aa6"));
  out.rotation.x = -Math.PI / 2; out.position.set(W / 2, -0.02, H / 2); scene.add(out);
  // まわりのさく
  const fence = mat("#e9eef5");
  [[W / 2, -0.3, W + 0.6, 0.6], [W / 2, H + 0.3, W + 0.6, 0.6], [-0.3, H / 2, 0.6, H], [W + 0.3, H / 2, 0.6, H]].forEach(([x, z, w, d]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), fence); m.position.set(x, 0.6, z); scene.add(m);
  });
  // 陣地（チームの色の台）
  C.BASES.forEach((b, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(b.r * K, b.r * K, 0.12, 40), mat(C.TEAM_COL[i], { transparent: true, opacity: 0.55 }));
    m.position.set(b.x * K, 0.06, b.y * K); scene.add(m);
    const gate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4, b.r * K * 2.2), mat(C.TEAM_COL[i]));
    gate.position.set((i === 0 ? b.x - b.r - 20 : b.x + b.r + 20) * K, 2, b.y * K); scene.add(gate);
  });
  // 壁
  const wm = [mat("#5a7190"), mat("#7d97b6")];
  C.WALLS.forEach((w) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w.w * K, 2.4, w.h * K), [wm[0], wm[0], wm[1], wm[0], wm[0], wm[0]]);
    m.position.set((w.x + w.w / 2) * K, 1.2, (w.y + w.h / 2) * K); scene.add(m);
  });
  // 拠点
  B.points.forEach((p) => {
    const g = new THREE.Group(); g.position.set(p.x * K, 0, p.y * K);
    const pad = new THREE.Mesh(new THREE.CircleGeometry(C.PT_R * K, 48), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.18 }));
    pad.rotation.x = -Math.PI / 2; pad.position.y = 0.03; g.add(pad);
    const edge = new THREE.Mesh(new THREE.RingGeometry(C.PT_R * K - 0.15, C.PT_R * K, 64), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.7 }));
    edge.rotation.x = -Math.PI / 2; edge.position.y = 0.04; g.add(edge);
    const prog = new THREE.Mesh(new THREE.RingGeometry(C.PT_R * K - 0.6, C.PT_R * K - 0.25, 64, 1, 0, 0.001), new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide }));
    prog.rotation.x = -Math.PI / 2; prog.position.y = 0.05; g.add(prog);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 8), mat("#dfe6ef")); pole.position.y = 1.6; g.add(pole);
    // エリア（取ったチームの色。中にいると HS のゲージが早くたまる）
    const area = new THREE.Mesh(new THREE.RingGeometry(C.PT_R * K + 0.05, C.AREA_R * K, 64), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.16, depthWrite: false }));
    area.rotation.x = -Math.PI / 2; area.position.y = 0.02; area.visible = false; g.add(area);
    const aEdge = new THREE.Mesh(new THREE.RingGeometry(C.AREA_R * K - 0.12, C.AREA_R * K, 64), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.6, depthWrite: false }));
    aEdge.rotation.x = -Math.PI / 2; aEdge.position.y = 0.025; aEdge.visible = false; g.add(aEdge);
    const mark = textSprite(p.id, "#ffffff", 2.4); mark.position.y = 4.2; g.add(mark);
    scene.add(g);
    points.push({ p, pad, edge, prog, mark, area, aEdge, lastProg: null, lastOwner: null });
  });
  B.units.forEach((u) => units.set(u, makeDoll(u, C)));
}

// オリジナルの人形（このゲームのために作った形）
// 頭・顔（目・まゆ・口）・髪・胴（えり・ベルト・胸の六角形の紋章）・腕・足・ブーツ、ロールごとの装備
// 前は +x。腕と足は付け根で回せるようにしてあり、歩くとふる。
const SHADE = (hex, k) => { const c = new THREE.Color(hex); c.offsetHSL(0, 0, k); return c; };
function makeDoll(u, C, target) {
  const g = new THREE.Group();
  const col = u.ch.color, team = C.TEAM_COL[u.team];
  const M = {
    body: mat(col), bodyD: mat(SHADE(col, -0.18)), hair: mat(SHADE(col, -0.08)), hairL: mat(SHADE(col, 0.1)),
    skin: mat("#f3d6bf"), cloth: mat("#2a3142"), clothL: mat("#3d4760"), gold: mat("#e2b23c", { emissive: "#3a2600" }),
    white: mat("#f6f7fb"), metal: mat("#c9d3e0"), metalD: mat("#7d8a9e"), eye: new THREE.MeshBasicMaterial({ color: "#1b2030" }),
    shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }), team: mat(team, { emissive: SHADE(team, -0.35) }), wood: mat("#8a5a2b"), cheek: new THREE.MeshBasicMaterial({ color: "#f2a7a0", transparent: true, opacity: 0.6 })
  };
  M.cheek.userData.op = 0.6;
  const add = (geo, m, x, y, z, parent) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); (parent || g).add(o); return o; };
  // 影
  add(new THREE.CircleGeometry(0.62, 24), new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.22, depthWrite: false }), 0, 0.03, 0).rotation.x = -Math.PI / 2;
  // 足（付け根で回す）とブーツ
  const legs = [];
  [-0.17, 0.17].forEach((z) => {
    const hip = new THREE.Group(); hip.position.set(0, 0.78, z); g.add(hip);
    add(new THREE.CylinderGeometry(0.13, 0.12, 0.5, 10), M.cloth, 0, -0.27, 0, hip);
    add(new THREE.SphereGeometry(0.13, 10, 8), M.clothL, 0.02, -0.5, 0, hip); // ひざ
    const boot = add(new THREE.BoxGeometry(0.34, 0.2, 0.22), M.bodyD, 0.05, -0.68, 0, hip);
    add(new THREE.BoxGeometry(0.36, 0.05, 0.24), M.gold, 0.05, -0.58, 0, hip); // ブーツのふち
    boot.geometry.translate(0, 0, 0);
    legs.push(hip);
  });
  // 胴：上着・前のすそ・ベルト・えり・胸の紋章
  add(new THREE.CapsuleGeometry(0.36, 0.42, 4, 14), M.body, 0, 1.2, 0);
  const skirt = add(new THREE.CylinderGeometry(0.38, 0.46, 0.32, 14, 1, true), M.bodyD, 0, 0.86, 0); skirt.material.side = THREE.DoubleSide;
  add(new THREE.TorusGeometry(0.37, 0.05, 8, 22), M.gold, 0, 0.98, 0).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(0.12, 0.12, 0.12), M.gold, 0.37, 0.98, 0); // ベルトの金具
  add(new THREE.TorusGeometry(0.25, 0.06, 8, 18), M.white, 0, 1.56, 0).rotation.x = Math.PI / 2; // えり
  const emb = add(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 6), M.team, 0.35, 1.28, 0); emb.rotation.z = Math.PI / 2;
  const embR = add(new THREE.TorusGeometry(0.11, 0.02, 6, 6), M.gold, 0.37, 1.28, 0); embR.rotation.y = Math.PI / 2;
  add(new THREE.BoxGeometry(0.03, 0.5, 0.05), M.gold, 0.355, 1.27, 0).visible = false;
  // 腕（肩で回す）と手
  const arms = [];
  [-0.47, 0.47].forEach((z, i) => {
    const sh = new THREE.Group(); sh.position.set(0, 1.5, z); g.add(sh);
    add(new THREE.SphereGeometry(0.15, 12, 10), M.body, 0, 0, 0, sh);
    add(new THREE.CapsuleGeometry(0.1, 0.36, 4, 10), M.body, 0, -0.3, 0, sh);
    add(new THREE.CylinderGeometry(0.115, 0.115, 0.08, 10), M.gold, 0, -0.5, 0, sh); // そで口
    add(new THREE.SphereGeometry(0.12, 10, 8), M.skin, 0.02, -0.62, 0, sh);
    sh.rotation.x = i ? -0.12 : 0.12;
    arms.push(sh);
  });
  // 頭・顔
  const headG = new THREE.Group(); headG.position.set(0, 2.18, 0); g.add(headG);
  add(new THREE.SphereGeometry(0.5, 20, 16), M.skin, 0, 0, 0, headG);
  [-0.18, 0.18].forEach((z) => {
    const e = add(new THREE.SphereGeometry(0.1, 12, 10), M.eye, 0.43, -0.02, z, headG); e.scale.set(0.55, 1.35, 0.9);
    add(new THREE.SphereGeometry(0.035, 8, 6), M.shine, 0.48, 0.05, z - 0.03, headG);
    const br = add(new THREE.BoxGeometry(0.04, 0.035, 0.16), M.eye, 0.44, 0.17, z, headG); br.rotation.x = z > 0 ? 0.15 : -0.15;
    const ck = add(new THREE.CircleGeometry(0.06, 12), M.cheek, 0.455, -0.14, z * 1.35, headG); ck.rotation.y = Math.PI / 2 - z * 0.9;
  });
  add(new THREE.BoxGeometry(0.03, 0.03, 0.12), M.eye, 0.485, -0.2, 0, headG); // 口
  // 髪：上をおおう帽子形・前髪の房・横の髪・後ろ髪
  const cap = add(new THREE.SphereGeometry(0.54, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), M.hair, -0.03, 0.04, 0, headG);
  cap.rotation.z = 0.12;
  [-0.26, -0.09, 0.09, 0.26].forEach((z, i) => {
    const b = add(new THREE.ConeGeometry(0.13, 0.36, 8), i % 2 ? M.hairL : M.hair, 0.38, 0.26, z, headG);
    b.rotation.set(z * 0.8, 0, Math.PI - 0.45);
  });
  [-0.46, 0.46].forEach((z) => { const sd = add(new THREE.ConeGeometry(0.14, 0.5, 8), M.hair, 0.06, -0.1, z, headG); sd.rotation.set(0, 0, Math.PI); });
  const back = add(new THREE.SphereGeometry(0.42, 14, 10), M.hair, -0.18, -0.08, 0, headG); back.scale.set(0.8, 1.05, 1.05);
  // 作成ページの画像：顔に丸く貼る（目の代わり）
  if (u.ch.image) {
    const tx = new THREE.TextureLoader().load(u.ch.image); tx.colorSpace = THREE.SRGBColorSpace;
    const face = add(new THREE.CircleGeometry(0.36, 24), new THREE.MeshBasicMaterial({ map: tx }), 0.505, -0.03, 0, headG); face.rotation.y = Math.PI / 2;
    const fr = add(new THREE.TorusGeometry(0.36, 0.03, 6, 24), M.gold, 0.505, -0.03, 0, headG); fr.rotation.y = Math.PI / 2;
  }
  // ロールごとの装備（右手＝+z、左手＝-z）
  const role = u.ch.role, shot = u.ch.attack.type === "shot", bow = shot && /弓/.test(u.ch.desc || "");
  const R = arms[1], L = arms[0];
  const pad = (z) => { const p = add(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.metal, 0, 1.58, z); p.scale.set(1, 0.7, 1); add(new THREE.TorusGeometry(0.2, 0.025, 6, 16), M.gold, 0, 1.6, z).rotation.x = Math.PI / 2; };
  if (role === "タンク") {
    pad(-0.48); pad(0.48);
    // かぶと
    const helm = add(new THREE.SphereGeometry(0.56, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), M.metal, -0.02, 0.06, 0, headG);
    add(new THREE.TorusGeometry(0.53, 0.04, 8, 24), M.gold, -0.02, 0.06, 0, headG).rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.5, 0.1, 0.08), M.team, 0, 0.5, 0, headG);
    // 大盾（左手）
    const sh = new THREE.Group(); sh.position.set(0.25, -0.5, -0.12); L.add(sh);
    add(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 6), M.metal, 0, 0, 0, sh).rotation.z = Math.PI / 2;
    add(new THREE.TorusGeometry(0.6, 0.05, 6, 6), M.gold, 0.06, 0, 0, sh).rotation.y = Math.PI / 2;
    const se = add(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 6), M.team, 0.07, 0, 0, sh); se.rotation.z = Math.PI / 2;
    // ハンマー（右手）
    add(new THREE.CylinderGeometry(0.045, 0.045, 1.0, 8), M.wood, 0.12, -0.62, 0, R).rotation.z = Math.PI / 2;
    add(new THREE.BoxGeometry(0.32, 0.36, 0.5), M.metalD, 0.62, -0.62, 0, R);
    add(new THREE.BoxGeometry(0.34, 0.06, 0.52), M.gold, 0.62, -0.5, 0, R);
  } else if (bow) {
    // 弓（左手）と矢筒（背中）・頭の羽かざり
    const b = add(new THREE.TorusGeometry(0.62, 0.04, 6, 20, Math.PI * 0.9), M.wood, 0.12, -0.62, 0, L); b.rotation.set(0, 0, -Math.PI / 2 - Math.PI * 0.45);
    b.rotation.y = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.008, 0.008, 1.2, 4), M.white, -0.05, -0.62, 0, L);
    const q = add(new THREE.CylinderGeometry(0.13, 0.11, 0.7, 10), M.bodyD, -0.38, 1.35, -0.12); q.rotation.x = 0.4;
    [-0.05, 0.05].forEach((dz) => add(new THREE.ConeGeometry(0.05, 0.18, 4), M.white, -0.4, 1.78, -0.25 + dz));
    const f = add(new THREE.ConeGeometry(0.06, 0.45, 6), M.team, -0.2, 0.45, 0.3, headG); f.rotation.x = -0.6;
  } else if (shot) {
    // 二丁拳銃・ゴーグル
    [L, R].forEach((h) => {
      add(new THREE.BoxGeometry(0.42, 0.13, 0.1), M.cloth, 0.2, -0.62, 0, h);
      add(new THREE.BoxGeometry(0.08, 0.2, 0.08), M.clothL, 0.05, -0.72, 0, h);
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8), M.gold, 0.44, -0.6, 0, h).rotation.z = Math.PI / 2;
    });
    const gb = add(new THREE.TorusGeometry(0.52, 0.035, 6, 24), M.cloth, 0, 0.22, 0, headG); gb.rotation.x = Math.PI / 2; gb.rotation.y = 0.25;
    [-0.14, 0.14].forEach((z) => { const gl = add(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12), M.gold, 0.45, 0.3, z, headG); gl.rotation.z = Math.PI / 2 - 0.4;
      const ln = add(new THREE.CircleGeometry(0.075, 12), mat(team, { emissive: team }), 0.495, 0.315, z, headG); ln.rotation.y = Math.PI / 2; ln.rotation.x = 0; });
  } else if (role === "スプリンター") {
    // 双短剣・マフラー
    [L, R].forEach((h) => {
      const bl = add(new THREE.BoxGeometry(0.55, 0.05, 0.1), M.metal, 0.3, -0.62, 0, h);
      add(new THREE.ConeGeometry(0.05, 0.15, 4), M.metal, 0.62, -0.62, 0, h).rotation.z = -Math.PI / 2;
      add(new THREE.BoxGeometry(0.05, 0.08, 0.22), M.gold, 0.04, -0.62, 0, h);
    });
    add(new THREE.TorusGeometry(0.28, 0.09, 8, 18), M.team, 0, 1.6, 0).rotation.x = Math.PI / 2;
    [-0.08, 0.08].forEach((dz, i) => { const t = add(new THREE.BoxGeometry(0.06, 0.6, 0.16), M.team, -0.32, 1.35 - i * 0.06, dz * 2); t.rotation.z = 0.5 + i * 0.15; });
  } else {
    pad(-0.48); pad(0.48);
    // 大剣（右手）・マント
    const sw = new THREE.Group(); sw.position.set(0.1, -0.62, 0); sw.rotation.z = -0.35; R.add(sw);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.32, 8), M.cloth, 0, 0, 0, sw).rotation.z = Math.PI / 2;
    add(new THREE.BoxGeometry(0.08, 0.1, 0.46), M.gold, 0.17, 0, 0, sw);
    add(new THREE.BoxGeometry(1.4, 0.09, 0.22), M.metal, 0.9, 0, 0, sw);
    add(new THREE.BoxGeometry(1.2, 0.1, 0.04), M.white, 0.85, 0, 0, sw);
    add(new THREE.ConeGeometry(0.12, 0.26, 4), M.metal, 1.72, 0, 0, sw).rotation.z = -Math.PI / 2;
    const cape = add(new THREE.BoxGeometry(0.06, 1.0, 0.8), M.bodyD, -0.38, 1.05, 0); cape.rotation.z = -0.12;
    add(new THREE.BoxGeometry(0.07, 0.08, 0.82), M.gold, -0.37, 1.53, 0);
  }
  const mats = Object.values(M);
  // 足元の輪（チームの色。自分は金色も重ねる）
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 32), new THREE.MeshBasicMaterial({ color: team, transparent: true, opacity: 0.9 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
  if (u.isPlayer) {
    const ar = (u.ch.attack.range + 22) * K;
    const range = new THREE.Mesh(new THREE.RingGeometry(ar - 0.12, ar, 64), new THREE.MeshBasicMaterial({ color: "#5fe08a", transparent: true, opacity: 0.55, depthWrite: false }));
    range.rotation.x = -Math.PI / 2; range.position.y = 0.05; g.add(range);
    const me = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.3, 32), new THREE.MeshBasicMaterial({ color: "#ffd24a" }));
    me.rotation.x = -Math.PI / 2; me.position.y = 0.07; g.add(me);
  }
  const guard = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), new THREE.MeshBasicMaterial({ color: "#8fd0ff", transparent: true, opacity: 0.22, depthWrite: false }));
  guard.position.y = 1.1; guard.visible = false; g.add(guard);
  g.userData = { guard, mats, legs, arms, headG };
  (target || scene).add(g);
  return g;
}

// 歩くと手足をふる。止まっているときは少し息をする
function animDoll(g, moving, now) {
  const d = g.userData; if (!d.legs) return;
  const t = now / 1000, w = moving ? Math.sin(t * 12) * 0.7 : 0;
  d.legs[0].rotation.z = w; d.legs[1].rotation.z = -w;
  d.arms[0].rotation.z = -w * 0.8; d.arms[1].rotation.z = w * 0.8;
  d.headG.position.y = 2.18 + (moving ? 0 : Math.sin(t * 2.2) * 0.025);
}
// ---------- 毎フレーム ----------
function resize(w, h) {
  if (!renderer) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 68 : 55; // 縦画面は少し広く見せる
  camera.updateProjectionMatrix();
}

function render(B, dt) {
  const now = performance.now();
  // ユニット
  B.units.forEach((u) => {
    const g = units.get(u); if (!g) return;
    g.visible = u.alive;
    if (!u.alive) return;
    g.position.set(u.x * K, 0, u.y * K);
    g.rotation.y = -u.dir;
    const moving = Math.hypot(u.x - (g.userData.lx || u.x), u.y - (g.userData.ly || u.y)) > 0.5;
    g.userData.lx = u.x; g.userData.ly = u.y;
    g.position.y = moving ? Math.abs(Math.sin(now / 90)) * 0.12 : 0; // 走っているときに少しはねる
    g.userData.guard.visible = u.fx.guard[1] > 0;
    const blink = (u.fx.invuln || 0) > 0 && Math.floor(now / 80) % 2;
    if (g.userData.blink !== !!blink) { g.userData.blink = !!blink; g.userData.mats.forEach((m) => { m.transparent = true; m.opacity = blink ? 0.4 : (m.userData.op || 1); }); }
    animDoll(g, moving, now);
    g.rotation.z = u.fx.stun > 0 ? Math.sin(now / 80) * 0.08 : 0;
  });
  // 拠点
  points.forEach((o) => {
    const p = o.p, pr = Math.round(Math.abs(p.prog));
    if (pr !== o.lastProg || p.owner !== o.lastOwner || p.contested !== o.lastCont) {
      o.prog.geometry.dispose();
      o.prog.geometry = new THREE.RingGeometry(C.PT_R * K - 0.6, C.PT_R * K - 0.25, 64, 1, Math.PI / 2, Math.max(0.001, Math.PI * 2 * pr / 100));
      o.prog.material.color.set(p.prog >= 0 ? C.TEAM_COL[0] : C.TEAM_COL[1]);
      o.pad.material.color.set(p.owner >= 0 ? C.TEAM_COL[p.owner] : "#ffffff");
      o.pad.material.opacity = p.owner >= 0 ? 0.35 : 0.18;
      o.edge.material.color.set(p.contested ? "#ffe066" : "#ffffff");
      o.mark.material.color.set(p.owner >= 0 ? C.TEAM_COL[p.owner] : "#ffffff");
      o.area.visible = o.aEdge.visible = p.owner >= 0;
      if (p.owner >= 0) { o.area.material.color.set(C.TEAM_COL[p.owner]); o.aEdge.material.color.set(C.TEAM_COL[p.owner]); }
      o.lastProg = pr; o.lastOwner = p.owner; o.lastCont = p.contested;
    }
    o.mark.position.y = 4.2 + Math.sin(now / 500 + p.x) * 0.15;
  });
  // 弾（使い回し）
  while (bullets.length < B.bullets.length) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    scene.add(m); bullets.push(m);
  }
  bullets.forEach((m, i) => {
    const b = B.bullets[i];
    m.visible = !!b; if (!b) return;
    m.position.set(b.x * K, 1.2, b.y * K);
    m.scale.setScalar(b.big ? 1.6 : 1);
    m.material.color.set(b.team === 0 ? "#9fd0ff" : "#ff9f9f");
  });
  // 効果（攻撃の扇・輪）
  const alive = new Set(B.effects);
  effects.forEach((m, e) => { if (!alive.has(e)) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); effects.delete(e); } });
  B.effects.forEach((e) => {
    let m = effects.get(e);
    if (!m) {
      const geo = e.k === "arc"
        ? new THREE.CircleGeometry(e.r * K, 24, -(e.a + e.arc / 2), e.arc)
        : new THREE.RingGeometry(Math.max(0.01, e.r * K - (e.fill ? e.r * K : 0.35)), e.r * K, 48);
      m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: e.c, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(e.x * K, 0.15, e.y * K);
      scene.add(m); effects.set(e, m);
    }
    m.material.opacity = 0.65 * (e.t / e.T);
    if (e.k !== "arc" && !e.fill) m.scale.setScalar(1.1 - 0.1 * (e.t / e.T));
  });
  // 押さえているカードの範囲（地面の扇・円・帯）
  const pv = B.preview;
  if (!preview) {
    preview = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: "#ffe066", transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    preview.position.y = 0.12; scene.add(preview);
  }
  preview.visible = !!(pv && B.me.alive);
  if (preview.visible) {
    const key = pv.k + "|" + pv.r + "|" + (pv.arc || 0) + "|" + (pv.w || 0);
    if (key !== preview.userData.key) {
      preview.geometry.dispose();
      const R = pv.r * K;
      let geo;
      if (pv.k === "arc") geo = new THREE.CircleGeometry(R, 32, -pv.arc / 2, pv.arc);
      else if (pv.k === "circle") geo = new THREE.CircleGeometry(R, 48);
      else { geo = new THREE.PlaneGeometry(R, pv.w * K); geo.translate(R / 2, 0, 0); }
      geo.rotateX(-Math.PI / 2);
      preview.geometry = geo; preview.userData.key = key;
    }
    preview.position.x = B.me.x * K; preview.position.z = B.me.y * K;
    preview.rotation.y = -(pv.dir || 0);
    preview.material.color.set(pv.armed ? "#ffd24a" : pv.sup ? "#7ef08a" : "#ffe066");
    preview.material.opacity = pv.armed ? 0.5 : 0.3;
  }
  // カメラ：自分のキャラの後ろ斜め上から、敵の陣地のほう（+x）を見る
  const me = B.me, fx = (me.alive ? me.x : C.BASES[0].x) * K, fz = (me.alive ? me.y : C.BASES[0].y) * K;
  // 縦画面：少し後ろ・高めから。横画面：下にカードバーがあるので、見る位置をキャラに近づけてキャラを画面の上寄りにする
  // 視点：B.camYaw（左右の向き）と B.camPitch（高さ）は、半円の外をスライドして変える
  const tall = camera.aspect < 1, yaw = B.camYaw || 0, pitch = B.camPitch || 1;
  const back = tall ? CAM_BACK * 1.25 : CAM_BACK * 0.95, up = (tall ? CAM_UP * 1.2 : CAM_UP * 0.95) * pitch, ahead = tall ? CAM_AHEAD : 1.5;
  const fwx = Math.cos(yaw), fwz = Math.sin(yaw);
  camPos.set(fx - fwx * back, up, fz - fwz * back);
  camLook.set(fx + fwx * ahead, 0, fz + fwz * ahead);
  const k = Math.min(1, dt * 8);
  if (!B._camInit) { camera.position.copy(camPos); B._camLook = camLook.clone(); B._camInit = true; }
  camera.position.lerp(camPos, k); B._camLook.lerp(camLook, k);
  camera.lookAt(B._camLook);
  renderer.render(scene, camera);
}

// 3Dの点 → 画面の位置（重ねて描く文字や体力バー用）。h は高さ（3Dの長さ）。
function project(x, y, h, w, hh) {
  v3.set(x * K, h, y * K).project(camera);
  return { x: (v3.x + 1) / 2 * w, y: (1 - v3.y) / 2 * hh, on: v3.z < 1 && v3.z > -1, d: camera.position.distanceTo(new THREE.Vector3(x * K, h, y * K)) };
}

// ---------- ロビー：選んでいるヒーローを台の上に立たせる（バトルとは別の画面） ----------
let lob = null;
function lobbyShow(canvas, ch) {
  if (!lob) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight("#ffffff", "#3a2a50", 1.7));
    const key = new THREE.DirectionalLight("#ffe2b0", 1.6); key.position.set(8, 10, 6); sc.add(key);
    const rim = new THREE.DirectionalLight("#6fb8ff", 1.2); rim.position.set(-8, 6, -6); sc.add(rim);
    const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    // 六角形の台（このゲームの拠点の形）と光る輪
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.45, 6), mat("#1e2c4a")); base.position.y = -0.23; sc.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.06, 6), mat("#2c4470")); top.position.y = 0.02; sc.add(top);
    const edge = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.95, 6), new THREE.MeshBasicMaterial({ color: "#ffc24a", side: THREE.DoubleSide }));
    edge.rotation.x = -Math.PI / 2; edge.position.y = 0.06; sc.add(edge);
    const glow = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.7, 48), new THREE.MeshBasicMaterial({ color: "#ff8a2a", transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = -0.4; sc.add(glow);
    lob = { r, sc, cam, canvas, doll: null, chKey: "", raf: 0, t: 0, tap: 0, glow, last: 0 };
    canvas.addEventListener("pointerdown", () => { lob.tap = 1; });
  }
  const key = ch.id + "|" + ch.color + "|" + ch.role + "|" + (ch.image ? ch.image.length : 0);
  if (key !== lob.chKey) {
    if (lob.doll) lob.sc.remove(lob.doll);
    lob.doll = makeDoll({ ch, team: 0, isPlayer: false }, { TEAM_COL: ["#3f9bff", "#ff5050"] }, lob.sc);
    lob.doll.scale.setScalar(1.25); lob.chKey = key;
  }
  if (!lob.raf) { lob.last = performance.now(); lob.raf = requestAnimationFrame(lobbyLoop); }
  return true;
}
function lobbyLoop(now) {
  if (!lob || !lob.raf) return;
  lob.raf = requestAnimationFrame(lobbyLoop);
  const dt = Math.min(0.05, (now - lob.last) / 1000); lob.last = now; lob.t += dt;
  const w = lob.canvas.clientWidth, h = lob.canvas.clientHeight; if (!w || !h) return;
  if (lob.canvas.width !== Math.round(w * lob.r.getPixelRatio()) || lob.canvas.height !== Math.round(h * lob.r.getPixelRatio())) {
    lob.r.setSize(w, h, false); lob.cam.aspect = w / h; lob.cam.updateProjectionMatrix();
  }
  // カメラ：正面（+x）から少し見下ろす。縦長の画面は少し引く
  const far = lob.cam.aspect < 0.8 ? 13 : 10.5;
  lob.cam.position.set(far, 3.2, 0); lob.cam.lookAt(0, 1.45, 0);
  // ゆっくり左右に向きを変える。タップすると1回転して跳ねる
  if (lob.tap > 0) lob.tap = Math.max(0, lob.tap - dt * 1.4);
  const spin = lob.tap > 0 ? (1 - lob.tap) * Math.PI * 2 : 0;
  lob.doll.rotation.y = Math.sin(lob.t * 0.6) * 0.5 + spin;
  animDoll(lob.doll, lob.tap > 0, now);
  lob.doll.position.y = lob.tap > 0 ? Math.sin((1 - lob.tap) * Math.PI) * 0.8 : Math.sin(lob.t * 2) * 0.04;
  lob.glow.material.opacity = 0.25 + Math.sin(lob.t * 2) * 0.1;
  lob.r.render(lob.sc, lob.cam);
}
function lobbyHide() { if (lob && lob.raf) { cancelAnimationFrame(lob.raf); lob.raf = 0; } }

window.PS3D = { init, build, render, resize, project, lobbyShow, lobbyHide, get ready() { return !!renderer; } };
window.dispatchEvent(new Event("ps3d-ready"));
