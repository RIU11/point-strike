// ポイントストライク：5つのタブ（ホーム・バトル・ヒーロー・カード・ガチャ）とバトル
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const { store, esc, clamp, num, TYPES } = PS;
  let CHARS = PS.loadChars();
  let CARDS = PS.loadCards();
  function reload() { CHARS = PS.loadChars(); CARDS = PS.loadCards(); }

  // ---------- データ ----------
  // 持っているカード（id → 枚数）。作成ページで作ったカードは最初から持っている扱い。
  const ownedCards = () => store.get("owned", {});
  const countOf = (c) => Math.max(c.custom ? 1 : 0, ownedCards()[c.id] || 0);
  const allCards = () => CARDS.filter((c) => countOf(c) > 0);
  const cardById = (id) => CARDS.find((c) => c.id === id && countOf(c) > 0) || null;
  const charById = (id) => CHARS.find((c) => c.id === id) || CHARS[0];
  const sel = { charId: store.get("char", CHARS[0] && CHARS[0].id), deck: store.get("deck", [null, null, null, null]), slot: 0 };
  function cleanDeck() {
    sel.deck = [0, 1, 2, 3].map((i) => (sel.deck[i] && cardById(sel.deck[i]) ? sel.deck[i] : null));
    store.set("deck", sel.deck);
  }
  function statsOf(ch, deckIds) {
    const s = { hp: ch.hp, atk: ch.atk, def: ch.def };
    deckIds.forEach((id) => { const c = id && cardById(id); if (c) { s.hp += num(c.hp, 0); s.atk += num(c.atk, 0); s.def += num(c.def, 0); } });
    s.hp = Math.max(1, s.hp); s.atk = Math.max(1, s.atk); s.def = Math.max(0, s.def);
    return s;
  }
  // プレイヤー（名前・ランク・コイン・戦績）
  const player = () => Object.assign({ name: "プレイヤー", coin: 1000, rank: 1, xp: 0, win: 0, lose: 0, draw: 0 }, store.get("player", {}));
  const savePlayer = (p) => store.set("player", p);
  const needXp = (rank) => 200 + rank * 50;

  // ---------- 画面（メイン・バトル・リザルト） ----------
  let current = "main";
  function go(name) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === "scr-" + name));
    current = name;
    if (name === "main") showTab(tab); else lobbyHide();
  }

  // ---------- タブ ----------
  let tab = store.get("tab", "home");
  function showTab(name) {
    tab = name; store.set("tab", name);
    if (name !== "home") lobbyHide();
    reload(); cleanDeck();
    document.querySelectorAll("#tabbar [data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
    document.querySelectorAll(".page").forEach((p) => p.classList.toggle("on", p.id === "pg-" + name));
    renderTop();
    ({ home: renderHome, battle: renderBattleTab, hero: renderHero, card: renderDeck, gacha: renderGacha })[name]();
    $("#pages").scrollTop = 0;
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-tab]"); if (t) { showTab(t.dataset.tab); return; }
    const m = e.target.closest("[data-modal]"); if (m) { openModal(m.dataset.modal); return; }
    const c = e.target.closest("[data-close]"); if (c) c.closest(".modal").classList.add("hidden");
  });
  function openModal(name) {
    if (name === "record") {
      const p = player(), n = p.win + p.lose + p.draw;
      $("#rec-body").innerHTML = "<p>バトル " + n + "回<br>勝ち " + p.win + "・負け " + p.lose + "・引き分け " + p.draw +
        "<br>勝率 " + (n ? Math.round(p.win / n * 100) : 0) + "%</p><p>RANK " + p.rank + "（次まで " + (needXp(p.rank) - p.xp) + "）</p>";
    }
    $("#md-" + name).classList.remove("hidden");
  }

  // 上のバー
  function renderTop() {
    const p = player(), ch = charById(sel.charId);
    $("#pl-ava").innerHTML = PS.avatarHtml(ch, 40);
    $("#pl-name").textContent = p.name;
    $("#pl-rank").textContent = p.rank;
    $("#pl-xp").style.width = clamp(p.xp / needXp(p.rank) * 100, 0, 100) + "%";
    $("#pl-coin").textContent = p.coin;
  }
  // 表示：3D／2D の切りかえ
  function viewLabel() { $("#hm-view-txt").textContent = "表示：" + (store.get("view", "3d") === "3d" ? "3D" : "2D"); }
  $("#hm-view").addEventListener("click", () => { store.set("view", store.get("view", "3d") === "3d" ? "2d" : "3d"); viewLabel(); });
  viewLabel();
  $("#hm-name").addEventListener("click", () => {
    const p = player(), v = prompt("プレイヤー名（12文字まで）", p.name);
    if (v == null) return; p.name = v.trim().slice(0, 12) || "プレイヤー"; savePlayer(p); renderTop();
  });

  // ホーム：選んでいるヒーローを大きく
  // ロビー：真ん中にヒーローの3D人形、右下に今のデッキと大きなバトルボタン
  function renderHome() {
    const ch = charById(sel.charId);
    $("#lb-name").textContent = ch.name; $("#lb-role").textContent = ch.role;
    $("#lb-deck").innerHTML = sel.deck.map((id) => { const c = id && cardById(id); return c ? PS.cardFaceHtml(c) : '<div class="cface empty"></div>'; }).join("");
    $("#lb-el").innerHTML = "属性 " + elementBadge(deckElement(sel.deck));
    let ok = false;
    if (window.PS3D && PS3D.lobbyShow) { try { ok = PS3D.lobbyShow($("#lobby3d"), ch); } catch (e) { console.warn("ロビーの3Dを使えないので絵で表示します", e); } }
    $("#lobby3d").classList.toggle("hidden", !ok);
    $("#home-hero").innerHTML = ok ? "" : PS.avatarHtml(ch, 170);
  }
  const lobbyHide = () => { if (window.PS3D && PS3D.lobbyHide) PS3D.lobbyHide(); };
  addEventListener("ps3d-ready", () => { if (current === "main" && tab === "home") renderHome(); });
  $("#lb-battle").addEventListener("click", () => startBattle());

  // バトルタブ
  function renderBattleTab() {
    const p = player(), ch = charById(sel.charId), s = statsOf(ch, sel.deck);
    $("#bt-rank").textContent = p.rank;
    $("#bt-me").innerHTML = '<div class="bm-head">' + PS.avatarHtml(ch, 48) + "<div><b>" + esc(ch.name) + "</b><br><small>" + esc(ch.role) + "</small></div>" +
      '<button class="btn ghost sm" data-tab="hero">変更</button></div>' +
      '<div class="bm-deck">' + sel.deck.map((id) => { const c = id && cardById(id); return c ? PS.cardFaceHtml(c) : '<div class="cface empty"></div>'; }).join("") +
      '<button class="btn ghost sm" data-tab="card">編集</button></div>' +
      '<div class="bm-stat"><span>⚔ ' + s.atk + "</span><span>🛡 " + s.def + "</span><span>♥ " + s.hp + "</span><span>属性 " + elementBadge(deckElement(sel.deck)) + "</span></div>";
    const n = p.win + p.lose + p.draw;
    $("#bt-rec").textContent = "戦績：" + n + "戦 " + p.win + "勝 " + p.lose + "敗 " + p.draw + "分";
  }
  $("#bt-start").addEventListener("click", () => startBattle());
  const elementBadge = (e) => '<b style="color:' + PS.ELEMENTS[e].color + '">' + PS.ELEMENTS[e].label + "</b>";

  // ヒーロータブ：上にプレート、下にロールごとの一覧
  function renderHero() {
    $("#hero-plate").innerHTML = PS.plateHtml(charById(sel.charId));
    const groups = PS.ROLES.map((r) => [r, CHARS.filter((c) => c.role === r)]).filter((g) => g[1].length);
    const RI = { "アタッカー": "atk", "タンク": "tank", "ガンナー": "gun", "スプリンター": "spr" };
    const tile = (c) => '<div class="hr-tile' + (c.id === sel.charId ? " sel" : "") + '" data-ch="' + esc(c.id) + '" style="--cc:' + c.color + '">' +
      '<span class="hr-bg"></span><span class="hr-ri"><svg class="ic"><use href="#i-r-' + (RI[c.role] || "atk") + '"/></svg></span>' + PS.avatarHtml(c, 56) +
      '<div class="nm">' + esc(c.name) + "</div>" + (c.custom ? '<span class="hr-tag">自作</span>' : "") + "</div>";
    $("#hero-list").innerHTML = groups.map((g) => '<div class="hr-role"><span><svg class="ic"><use href="#i-r-' + (RI[g[0]] || "atk") + '"/></svg>' + esc(g[0]) + '</span></div><div class="hr-grid">' + g[1].map(tile).join("") + "</div>").join("") +
      '<div class="hr-role">オリジナルを作る</div><div class="hr-grid"><a class="hr-tile add" href="maker.html"><div class="ava" style="width:60px;height:60px;background:#ffffff14">＋</div><div class="nm">作る</div></a></div>';
  }
  $("#hero-list").addEventListener("click", (e) => {
    const t = e.target.closest("[data-ch]"); if (!t) return;
    sel.charId = t.dataset.ch; store.set("char", sel.charId); renderHero(); renderTop();
  });

  // カードタブ：デッキ4枚＋合計＋持っているカード
  let cardView = "art";
  function cardHtml(c, extra) {
    const a = c.ability, n = countOf(c);
    const plus = n > 1 ? '<span class="cplus">+' + (n - 1) + "</span>" : "";
    const inDeck = sel.deck.includes(c.id) ? '<span class="cin">DECK</span>' : "";
    if (cardView === "art") return '<div class="cg-item' + (extra || "") + '" data-card="' + esc(c.id) + '">' + PS.cardFaceHtml(c) + plus + inDeck + "</div>";
    return '<div class="card' + (extra || "") + '" data-card="' + esc(c.id) + '"><div class="cg-item">' + PS.cardFaceHtml(c) + plus + inDeck + "</div>" +
      '<div class="cinfo"><div class="cn">' + esc(c.name) + '</div><div class="cs">攻' + c.atk + " 防" + c.def + " 体" + c.hp + "</div>" +
      '<div class="cd">' + esc(TYPES[a.type].label) + "・" + a.cooldown + "秒：" + esc(a.desc) + "</div>" + (c.desc ? '<div class="cd">' + esc(c.desc) + "</div>" : "") + "</div></div>";
  }
  function elementLine(e) {
    const E = PS.ELEMENTS[e], w = WEAK[e];
    return '<b style="color:' + E.color + '">' + E.label + "</b>" + (w ? "（弱点：" + PS.ELEMENTS[w].label + "）" : "（弱点なし）");
  }
  function renderDeck() {
    cleanDeck();
    const ch = charById(sel.charId);
    $("#deck-slots").innerHTML = sel.deck.map((id, i) => {
      const c = id && cardById(id);
      return '<div class="slot' + (i === sel.slot ? " active" : "") + (c ? " filled" : "") + '" data-slot="' + i + '">' +
        (c ? PS.cardFaceHtml(c, "fill") : "スロット" + (i + 1) + "<br>（空き）") + "</div>";
    }).join("");
    const s = statsOf(ch, sel.deck);
    const bar = (ic, label, v, max) => '<div class="tot-row"><span>' + ic + " " + label + '</span><span class="tot-bar"><i style="width:' + clamp(v / max * 100, 3, 100) + '%"></i><b>' + v + "</b></span></div>";
    $("#deck-total").innerHTML = '<div class="tot-head">' + esc(ch.name) + "（" + esc(ch.role) + "）でのデッキ総合力</div>" +
      bar("⚔", "攻撃", s.atk, 400) + bar("🛡", "防御", s.def, 400) + bar("♥", "体力", s.hp, 4000) +
      '<div class="tot-el">属性：' + elementLine(deckElement(sel.deck)) + '<br><small>一番左のカードの属性になります。バトル中にカードを下に引っぱると、その属性に変えられます。</small></div>';
    const list = allCards();
    $("#card-count").textContent = "持っているカード " + list.length + "種類";
    $("#card-list").className = cardView === "art" ? "card-grid" : "card-list";
    $("#card-list").innerHTML = list.length ? list.map((c) => cardHtml(c, sel.deck.includes(c.id) ? " in" : "")).join("")
      : '<div class="empty">カードがまだありません。<br>・ガチャで引く（cards.js のカード）<br>・ホームの「キャラ・カード作成」で作る<br>のどちらかで増やせます。カードなしでも出撃できます。</div>';
  }
  $("#card-view").addEventListener("click", () => { cardView = cardView === "art" ? "text" : "art"; $("#card-view").textContent = cardView === "art" ? "説明を表示" : "絵だけ表示"; renderDeck(); });
  $("#deck-slots").addEventListener("click", (e) => {
    const t = e.target.closest("[data-slot]"); if (!t) return;
    const i = +t.dataset.slot;
    if (sel.slot === i && sel.deck[i]) sel.deck[i] = null; // 選んでいるスロットをもう一度押すと外す
    sel.slot = i; store.set("deck", sel.deck); renderDeck();
  });
  $("#card-list").addEventListener("click", (e) => {
    const t = e.target.closest("[data-card]"); if (!t) return;
    const id = t.dataset.card, at = sel.deck.indexOf(id);
    if (at >= 0) { sel.deck[at] = null; sel.slot = at; }
    else { sel.deck[sel.slot] = id; const nx = sel.deck.indexOf(null); if (nx >= 0) sel.slot = nx; }
    store.set("deck", sel.deck); renderDeck();
  });

  // ガチャ
  const RATES = [["UR", 0.05], ["SR", 0.25], ["R", 0.70]];
  function gachaPool() { return CARDS.filter((c) => c.rarity !== "N" || true); }
  function renderGacha() {
    const pool = gachaPool();
    $("#gc-sub").textContent = pool.length ? "出るカード " + pool.length + "種類" : "出るカードがありません";
    const p = player();
    $("#gc-1").disabled = !pool.length || p.coin < 100;
    $("#gc-10").disabled = !pool.length || p.coin < 1000;
  }
  function drawOne(pool) {
    let r = Math.random(), rar = "R";
    for (const [k, v] of RATES) { if (r < v) { rar = k; break; } r -= v; }
    const same = pool.filter((c) => (c.rarity === "N" ? "R" : c.rarity) === rar);
    const from = same.length ? same : pool; // そのレア度のカードがなければ全体から
    return from[Math.floor(Math.random() * from.length)];
  }
  function pull(n) {
    const pool = gachaPool(), p = player(), cost = n * 100;
    if (!pool.length || p.coin < cost) return null;
    p.coin -= cost; savePlayer(p);
    const o = ownedCards(), got = [];
    for (let i = 0; i < n; i++) { const c = drawOne(pool); const isNew = !c.custom && !(o[c.id] > 0); o[c.id] = (o[c.id] || 0) + 1; /* この10連の中で先に出たものも数える */ got.push({ c, isNew }); }
    store.set("owned", o);
    $("#gc-cards").innerHTML = got.map((g, i) => '<div class="gc-card" style="animation-delay:' + (i * 0.08) + 's">' + PS.cardFaceHtml(g.c) + (g.isNew ? '<span class="gc-new">NEW</span>' : "") + "</div>").join("");
    $("#md-gacha").classList.remove("hidden");
    renderTop(); renderGacha();
    return got;
  }
  $("#gc-1").addEventListener("click", () => pull(1));
  $("#gc-10").addEventListener("click", () => pull(10));

  // ======================================================================
  // バトル
  // ======================================================================
  const W = 1800, H = 1000, TIME = 180, RESPAWN = 6;
  const TEAM_COL = ["#3f9bff", "#ff5050"];
  const BASES = [{ x: 110, y: 500, r: 130 }, { x: W - 110, y: 500, r: 130 }];
  const PT_R = 95;
  const AREA_R = 240, AREA_BOOST = 2; // 取った拠点のまわりのエリア。中にいると HS のゲージが2倍でたまる
  function inOwnArea(u) { return !!B && B.points.some((p) => p.owner === u.team && Math.hypot(u.x - p.x, u.y - p.y) < AREA_R); }
  const WALL_HALF = [
    { x: 330, y: 240, w: 50, h: 170 }, { x: 330, y: 590, w: 50, h: 170 },
    { x: 690, y: 170, w: 150, h: 50 }, { x: 690, y: 780, w: 150, h: 50 },
    { x: 520, y: 80, w: 60, h: 110 }, { x: 520, y: 810, w: 60, h: 110 }
  ];
  const WALLS = WALL_HALF.concat(WALL_HALF.map((w) => ({ x: W - w.x - w.w, y: w.y, w: w.w, h: w.h })),
    [{ x: 875, y: 290, w: 50, h: 90 }, { x: 875, y: 620, w: 50, h: 90 }]);

  const cv = $("#cv"), ctx = cv.getContext("2d"), mini = $("#mini"), mctx = mini.getContext("2d");
  let B = null; // バトルの状態
  let raf = 0, lastT = 0;
  const input = { mx: 0, my: 0, keys: {} };

  // 属性：守る側の属性 → 弱点の属性（その属性の攻撃は1.2倍）。無属性に弱点はない。
  const WEAK = { fire: "water", water: "wood", wood: "fire" };
  const WEAK_RATE = 1.2;
  // キャラの属性＝デッキの一番左のカードの属性（一番左が空なら、左から見て最初のカード。カードなしは無属性）
  // バトル中にカードを下に引っぱると、そのカードの属性に変わる
  function deckElement(deckIds) {
    for (const id of deckIds) { const c = id && cardById(id); if (c) return c.element; }
    return "none";
  }
  function changeElement(u, i) {
    const c = u.cards[i]; if (!c || !u.alive || u.element === c.card.element) return false;
    u.element = c.card.element; // 表示は名前と体力バーの左の丸マークだけ
    return true;
  }
  function makeUnit(ch, team, slot, deckIds, isPlayer) {
    const s = statsOf(ch, deckIds);
    const u = {
      ch, team, slot, isPlayer, name: ch.name, r: 22,
      maxHp: s.hp, hp: s.hp, atk: s.atk, def: s.def, spd: ch.spd,
      x: 0, y: 0, dir: team === 0 ? 0 : Math.PI, alive: true, respawn: 0,
      atkCd: 0, hsG: 0, haCd: 0, // hsG：HSのゲージ（0〜1）
      cards: deckIds.map((id) => { const c = id && cardById(id); return c ? { card: c, cd: 0 } : null; }),
      element: deckElement(deckIds),
      fx: { guard: [0, 0], buff: [0, 0], speed: [0, 0], stun: 0 },
      dash: null, kills: 0, deaths: 0, capt: 0, dmg: 0,
      ai: { t: 0, goal: null, target: null, stuck: 0, lx: 0, ly: 0, side: 0, sideT: 0, ox: 0, oy: 0 }
    };
    placeAtBase(u);
    return u;
  }
  function placeAtBase(u) {
    const b = BASES[u.team];
    u.x = b.x + (u.team === 0 ? 20 : -20); u.y = b.y + (u.slot - 1) * 70;
    u.dir = u.team === 0 ? 0 : Math.PI;
  }
  function randomDeck() {
    const list = allCards().slice(); const d = [];
    while (d.length < 4 && list.length) d.push(list.splice(Math.floor(Math.random() * list.length), 1)[0].id);
    while (d.length < 4) d.push(null);
    return d;
  }
  function pickOthers(exclude, n) {
    let pool = CHARS.filter((c) => !exclude.includes(c.id));
    const out = [];
    for (let i = 0; i < n; i++) {
      if (!pool.length) pool = CHARS.slice();
      out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    return out;
  }

  function startBattle() {
    cleanDeck();
    const me = charById(sel.charId);
    const allies = pickOthers([me.id], 2);
    const enemies = pickOthers([], 3);
    const units = [makeUnit(me, 0, 0, sel.deck, true)];
    allies.forEach((c, i) => units.push(makeUnit(c, 0, i + 1, randomDeck(), false)));
    enemies.forEach((c, i) => units.push(makeUnit(c, 1, i, randomDeck(), false)));
    B = {
      units, me: units[0], time: TIME, start: 3, over: false, paused: false,
      points: [{ id: "A", x: 540, y: 500 }, { id: "B", x: 900, y: 500 }, { id: "C", x: 1260, y: 500 }].map((p) => ({ ...p, owner: -1, prog: 0 })),
      hold: [0, 0], bullets: [], effects: [], texts: [], cam: { x: 0, y: 0, s: 1 }
    };
    buildBar();
    go("battle");
    // 3D表示（使えなければ2D）
    B.v3d = false; B.camYaw = 0; B.camPitch = 1;
    if (store.get("view", "3d") === "3d" && window.PS3D) {
      try { if (!PS3D.ready) PS3D.init($("#cv3d")); PS3D.build(B, { W, H, WALLS, BASES, PT_R, TEAM_COL, AREA_R }); B.v3d = true; }
      catch (err) { console.warn("3Dを使えないので2Dで表示します", err); }
    }
    $("#cv3d").classList.toggle("hidden", !B.v3d);
    resize();
    try { if (matchMedia("(pointer: coarse)").matches && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) { /* 全画面にできない端末では無視 */ }
    cancelAnimationFrame(raf); lastT = performance.now(); raf = requestAnimationFrame(loop);
  }
  window.PSDebug = { get B() { return B; }, startBattle, go, showTab, sel, allCards, player, pull, reload };

  // ---------- 操作 ----------
  // 下のカードバー：左にHSゲージ、右にカード4枚
  function buildBar() {
    const me = B.me;
    $("#hsg-ava").innerHTML = PS.avatarHtml(me.ch, 52);
    $("#cb-cards").innerHTML = me.cards.map((c, i) => c
      ? '<div class="cb-card" data-cardslot="' + i + '" style="--el:' + PS.ELEMENTS[c.card.element].color + '">' + PS.cardFaceHtml(c.card) + '<i class="cb-cd"></i><s></s></div>'
      : '<div class="cb-card empty"></div>').join("");
    $("#st-atk").textContent = me.atk; $("#st-def").textContent = me.def; $("#st-hp").textContent = me.maxHp;
  }
  // HSゲージ（左のアイコンと周りのゲージ）：満タンのとき上にスライドで HS
  const hsg = $("#hsg");
  let hsSwipe = null;
  // 押さえている間は技の範囲を地面に出し、上にスライドしてから指を離すと発動（下に戻すとやめる）
  const UP = 36;
  const fired = (el) => { el.classList.add("fired"); setTimeout(() => el.classList.remove("fired"), 300); };
  hsg.addEventListener("pointerdown", (e) => {
    if (!B) return; e.preventDefault(); hsSwipe = { id: e.pointerId, y: e.clientY, armed: false };
    try { hsg.setPointerCapture(e.pointerId); } catch (err) { /* 捕まえられなくても続ける */ }
    setPreview(B.me.ch.hs);
  });
  hsg.addEventListener("pointermove", (e) => {
    if (!hsSwipe || e.pointerId !== hsSwipe.id) return;
    const dy = e.clientY - hsSwipe.y;
    hsg.style.transform = "translateY(" + clamp(dy, -40, 0) + "px)";
    hsSwipe.armed = dy < -UP; hsg.classList.toggle("armed", hsSwipe.armed);
    if (B.preview) B.preview.armed = hsSwipe.armed;
  });
  const hsEnd = (e) => {
    if (!hsSwipe || e.pointerId !== hsSwipe.id) return;
    if (e.type === "pointerup" && hsSwipe.armed && B && act(B.me, "hs")) fired(hsg);
    hsg.style.transform = ""; hsg.classList.remove("armed"); hsSwipe = null; setPreview(null);
  };
  hsg.addEventListener("pointerup", hsEnd); hsg.addEventListener("pointercancel", hsEnd);
  // カード：上にスライドして離すと発動。下に引っぱると属性を変える
  const cbar = $("#cb-cards");
  let swipe = null;
  cbar.addEventListener("pointerdown", (e) => {
    const el = e.target.closest("[data-cardslot]"); if (!el || !B) return;
    e.preventDefault(); swipe = { id: e.pointerId, el, y: e.clientY, i: +el.dataset.cardslot, done: false, armed: false };
    try { cbar.setPointerCapture(e.pointerId); } catch (err) { /* 古いブラウザ */ }
    const c = B.me.cards[swipe.i]; if (c) setPreview(c.card.ability);
  });
  cbar.addEventListener("pointermove", (e) => {
    if (!swipe || e.pointerId !== swipe.id || swipe.done) return;
    const dy = e.clientY - swipe.y;
    swipe.el.style.transform = "translateY(" + clamp(dy, -40, 24) + "px)";
    if (dy > 22) { swipe.done = true; swipe.armed = false; setPreview(null); if (changeElement(B.me, swipe.i)) fired(swipe.el); }
    else { swipe.armed = dy < -UP; if (B.preview) B.preview.armed = swipe.armed; }
    swipe.el.classList.toggle("armed", swipe.armed);
  });
  const swipeEnd = (e) => {
    if (!swipe || e.pointerId !== swipe.id) return;
    if (e.type === "pointerup" && swipe.armed && B && act(B.me, "card", swipe.i)) fired(swipe.el);
    swipe.el.style.transform = ""; swipe.el.classList.remove("armed"); swipe = null; setPreview(null);
  };
  cbar.addEventListener("pointerup", swipeEnd); cbar.addEventListener("pointercancel", swipeEnd);
  // 移動：下の半円の中をスライド（長押しで HA）。半円の外をスライドすると視点（カメラ）が回る。
  const HOLD_TIME = 0.45, HOLD_MOVE = 14;
  const joy = $("#joy"), knob = $("#joy-knob"), tl = $("#touch-all"), zone = $("#joyzone"), haHint = $("#ha-hint");
  let joyId = null, jx = 0, jy = 0, camId = null, cx0 = 0, cy0 = 0;
  const hold = { on: false, t: 0, done: false };
  function inZone(x, y) { // 半円（下が平ら）の中か
    const r = zone.getBoundingClientRect(), R = r.width / 2, ox = r.left + R, oy = r.bottom;
    return y <= oy + 4 && Math.hypot(x - ox, y - oy) <= R;
  }
  tl.addEventListener("pointerdown", (e) => {
    try { tl.setPointerCapture(e.pointerId); } catch (err) { /* 捕まえられなくても続ける */ }
    if (joyId === null && inZone(e.clientX, e.clientY)) {
      joyId = e.pointerId; jx = e.clientX; jy = e.clientY;
      joy.style.left = jx + "px"; joy.style.top = jy + "px"; joy.classList.remove("hidden"); knob.style.transform = "";
      joy.style.setProperty("--h", 0); zone.classList.add("on");
      hold.on = true; hold.t = 0; hold.done = false;
    } else if (camId === null) { camId = e.pointerId; cx0 = e.clientX; cy0 = e.clientY; }
  });
  tl.addEventListener("pointermove", (e) => {
    if (e.pointerId === camId && B) { // 視点：左右で向き、上下で高さ
      B.camYaw = (B.camYaw || 0) + (e.clientX - cx0) * 0.008;
      B.camPitch = clamp((B.camPitch || 1) + (e.clientY - cy0) * 0.004, 0.45, 1.7);
      cx0 = e.clientX; cy0 = e.clientY; return;
    }
    if (e.pointerId !== joyId) return;
    let dx = e.clientX - jx, dy = e.clientY - jy; const d = Math.hypot(dx, dy), m = 50;
    if (hold.on && !hold.done && d > HOLD_MOVE) { hold.on = false; joy.style.setProperty("--h", 0); } // 動かしたら移動だけ
    if (d > m) { dx = dx / d * m; dy = dy / d * m; }
    knob.style.transform = "translate(" + dx + "px," + dy + "px)";
    input.mx = d > 8 ? dx / m : 0; input.my = d > 8 ? dy / m : 0;
  });
  const joyEnd = (e) => {
    if (e.pointerId === camId) { camId = null; return; }
    if (e.pointerId !== joyId) return; joyId = null; input.mx = input.my = 0; joy.classList.add("hidden"); zone.classList.remove("on"); hold.on = false;
  };
  tl.addEventListener("pointerup", joyEnd); tl.addEventListener("pointercancel", joyEnd);
  // 毎フレーム：長押しの時間を数えて、たまったら HA
  function updateHold(dt) {
    if (!B || !hold.on || hold.done) return;
    hold.t += dt;
    joy.style.setProperty("--h", clamp(hold.t / HOLD_TIME, 0, 1));
    if (hold.t >= HOLD_TIME) {
      hold.done = true;
      if (act(B.me, "ha")) joy.classList.add("fired"); else joy.classList.add("nope");
      setTimeout(() => joy.classList.remove("fired", "nope"), 300);
    }
  }


  addEventListener("keydown", (e) => {
    input.keys[e.code] = true;
    if (current !== "battle" || !B || e.repeat) return;
    if (e.code === "KeyK") act(B.me, "hs");
    if (e.code === "KeyL") act(B.me, "ha");
    const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[e.code]; if (n != null) act(B.me, "card", n);
    if (e.code === "Escape") togglePause();
  });
  addEventListener("keyup", (e) => { input.keys[e.code] = false; });
  function keyMove() {
    const k = input.keys; let x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), y = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    const d = Math.hypot(x, y); return d ? [x / d, y / d] : [0, 0];
  }

  function togglePause(on) {
    if (!B || B.over) return;
    B.paused = on != null ? on : !B.paused;
    $("#pause-box").classList.toggle("hidden", !B.paused);
    if (!B.paused) { lastT = performance.now(); }
  }
  $("#b-pause").addEventListener("click", () => togglePause(true));
  $("#pz-resume").addEventListener("click", () => togglePause(false));
  $("#pz-quit").addEventListener("click", () => { togglePause(false); cancelAnimationFrame(raf); B = null; go("main"); });
  addEventListener("visibilitychange", () => { if (document.hidden && current === "battle") togglePause(true); });

  // ---------- 技の実行 ----------
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); };
  const enemiesOf = (u) => B.units.filter((v) => v.alive && v.team !== u.team);
  const alliesOf = (u) => B.units.filter((v) => v.alive && v.team === u.team);
  function nearestEnemy(u, maxD) {
    let best = null, bd = maxD;
    enemiesOf(u).forEach((v) => { const d = dist(u, v); if (d < bd) { bd = d; best = v; } });
    return best;
  }
  function aimFor(u, reach) { const t = nearestEnemy(u, reach); if (t) u.dir = Math.atan2(t.y - u.y, t.x - u.x); return u.dir; }
  function canAct(u) { return u.alive && u.fx.stun <= 0 && !u.dash && !u.rapid && B && B.start <= 0 && !B.over; }
  // 復活までの時間：はじめは短く、試合が進むほど長くなる（4秒 → 9秒）
  function respawnTime() { return Math.round((4 + 5 * clamp(1 - B.time / TIME, 0, 1)) * 10) / 10; }
  // 技の届く範囲の形（カードを押さえている間、地面に出す）
  function shapeOf(u, eff) {
    const t = eff.type, r = num(eff.range, 100);
    if (t === "melee" || t === "break") return { k: "arc", r: r + 22, arc: (eff.arc || (t === "break" ? 90 : 110)) * Math.PI / 180 };
    if (t === "rapid") return { k: "arc", r: r + 22, arc: (eff.arc || 70) * Math.PI / 180 };
    if (t === "shot") { const n = Math.max(1, Math.round(num(eff.count, 1))); return n > 1 ? { k: "arc", r, arc: Math.max(0.15, num(eff.spread, 40) * Math.PI / 180) } : { k: "line", r, w: eff.pierce ? 26 : 16 }; }
    if (t === "dash") return { k: "line", r: r + 22, w: 44 };
    if (t === "backstep") return { k: "line", r, w: 44, back: true };
    if (t === "spin" || t === "stun") return { k: "circle", r: r + 22 };
    return { k: "circle", r: eff.target === "ally" ? r : 34 };
  }
  function previewDir(u, eff) {
    const reach = (eff.range || 100) + (eff.type === "dash" ? 60 : 40), t = nearestEnemy(u, Math.max(reach, 160));
    return t ? Math.atan2(t.y - u.y, t.x - u.x) : u.dir;
  }
  function setPreview(eff) {
    if (!B) return;
    B.preview = eff ? Object.assign(shapeOf(B.me, eff), { eff, sup: PS.TYPES[eff.type] && PS.TYPES[eff.type].cat === "sup" }) : null;
  }

  // kind: "attack" / "hs" / "ha" / "card"
  function act(u, kind, idx) {
    if (!canAct(u)) return false;
    let eff, cdKey;
    if (kind === "attack") { if (u.atkCd > 0) return false; eff = u.ch.attack; u.atkCd = eff.interval || 0.6; }
    else if (kind === "hs") { if (u.hsG < 1) return false; eff = u.ch.hs; u.hsG = 0; hsCutIn(u); }
    else if (kind === "ha") eff = u.ch.ha; // HA はクールタイムなし（長押しのたびに出せる）
    else { const c = u.cards[idx]; if (!c || c.cd > 0) return false; eff = c.card.ability; c.cd = num(eff.cooldown, 10); }
    const reach = (eff.range || 100) + (eff.type === "dash" ? 60 : 40);
    aimFor(u, Math.max(reach, 160));
    run(u, eff, kind === "card" ? u.cards[idx].card.element : null, kind);
    if (kind !== "attack") addText(u.x, u.y - 46, kind === "card" ? u.cards[idx].card.name : eff.name, "#ffd24a", 0.9, 14);
    return true;
  }

  // 前方の扇の中の敵
  const inArc = (u, v, r, arc) => dist(u, v) <= r + v.r && angDiff(Math.atan2(v.y - u.y, v.x - u.x), u.dir) <= arc / 2 + 0.2;
  function run(u, eff, el, kind) {
    const t = eff.type, p = num(eff.power, 1), r = num(eff.range, 100), dur = num(eff.duration, 3);
    if (t === "melee" || t === "break") {
      // 近距離：一撃が重く、敵を押し返す（通常攻撃は押し返さない）。ガード破り：ガードを消す
      const arc = (eff.arc || (t === "break" ? 90 : 110)) * Math.PI / 180, brk = t === "break";
      enemiesOf(u).forEach((v) => {
        if (!inArc(u, v, r, arc)) return;
        hurt(u, v, p, el, brk);
        if (v.alive && kind !== "attack" && !brk) { const a = Math.atan2(v.y - u.y, v.x - u.x); v.x += Math.cos(a) * 34; v.y += Math.sin(a) * 34; v.rapid = null; collideWalls(v); }
      });
      B.effects.push({ k: "arc", x: u.x, y: u.y, a: u.dir, arc, r, t: 0.18, T: 0.18, c: brk ? "#ff7a3a" : u.ch.color });
    } else if (t === "rapid") {
      // 連打：何回も当てる。その間は動けない
      u.rapid = { left: Math.max(2, Math.round(num(eff.count, 5))), t: 0, p, r, arc: (eff.arc || 70) * Math.PI / 180, el };
    } else if (t === "spin") {
      enemiesOf(u).forEach((v) => { if (dist(u, v) <= r + v.r) hurt(u, v, p, el); });
      B.effects.push({ k: "ring", x: u.x, y: u.y, r, t: 0.25, T: 0.25, c: u.ch.color });
    } else if (t === "shot") {
      const n = Math.max(1, Math.round(num(eff.count, 1))), spread = (n > 1 ? num(eff.spread, 40) : 0) * Math.PI / 180, spd = num(eff.speed, 750);
      for (let i = 0; i < n; i++) {
        const a = u.dir + (n > 1 ? -spread / 2 + spread * i / (n - 1) : 0);
        B.bullets.push({ x: u.x + Math.cos(a) * u.r, y: u.y + Math.sin(a) * u.r, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, left: r, src: u, team: u.team, p, pierce: !!eff.pierce, hit: new Set(), big: !!eff.pierce || p >= 2, el });
      }
    } else if (t === "dash" || t === "backstep") {
      const a = t === "dash" ? u.dir : u.dir + Math.PI;
      u.dash = { a, left: r, spd: 950, p: t === "dash" ? p : 0, hit: new Set(), el };
      if (t === "backstep") u.fx.invuln = 0.25;
    } else if (t === "heal" || t === "guard" || t === "buff" || t === "speed") {
      const ts = eff.target === "ally" ? alliesOf(u).filter((v) => dist(u, v) <= r) : [u];
      ts.forEach((v) => {
        if (t === "heal") { const h = Math.round(v.maxHp * p); v.hp = Math.min(v.maxHp, v.hp + h); addText(v.x, v.y - 30, "+" + h, "#7ef08a"); }
        else { const key = t; if (v.fx[key][1] <= dur || v.fx[key][0] <= p) v.fx[key] = [p, dur]; }
      });
      B.effects.push({ k: "ring", x: u.x, y: u.y, r: eff.target === "ally" ? r : 34, t: 0.35, T: 0.35, c: { heal: "#7ef08a", guard: "#8fd0ff", buff: "#ff9a4a", speed: "#e7f05a" }[t], fill: true });
    } else if (t === "stun") {
      enemiesOf(u).forEach((v) => { if (dist(u, v) <= r + v.r) { if (p > 0) hurt(u, v, p, el); if (v.alive) { v.fx.stun = Math.max(v.fx.stun, dur); v.dash = null; v.rapid = null; } } });
      B.effects.push({ k: "ring", x: u.x, y: u.y, r, t: 0.3, T: 0.3, c: "#ffe066" });
    }
  }

  function hurt(src, v, power, el, brk) {
    if (!v.alive || (v.fx.invuln || 0) > 0) return;
    const atk = src.atk * (1 + (src.fx.buff[1] > 0 ? src.fx.buff[0] : 0));
    let d = atk * power * 100 / (100 + v.def);
    const weak = !!el && WEAK[v.element] === el;
    if (weak) d *= WEAK_RATE;
    if (brk) { // ガード破り：ガードを無視し、ガード中ならガードを消して大ダメージ
      if (v.fx.guard[1] > 0) { d *= PS.BREAK_RATE; v.fx.guard = [0, 0]; addText(v.x, v.y - 64, "ガード破り！", "#ff9a4a", 0.9, 14); }
    } else if (v.fx.guard[1] > 0) d *= 1 - clamp(v.fx.guard[0], 0, 0.9);
    d = Math.max(1, Math.round(d * (0.92 + Math.random() * 0.16)));
    v.hp -= d; src.dmg += d;
    addText(v.x + (Math.random() - 0.5) * 20, v.y - 30, d, weak ? "#ffd24a" : v.team === 0 ? "#ff8a7a" : "#fff", weak ? 0.9 : 0.7, weak ? 20 : 15);
    if (weak) addText(v.x, v.y - 52, "弱点！", "#ffd24a", 0.8, 13);
    if (v.ai) v.ai.hitBy = src;
    if (v.hp <= 0) {
      v.hp = 0; v.alive = false; v.respawn = v.respawnMax = respawnTime(); v.dash = null; v.rapid = null; src.kills++; v.deaths++;
      B.effects.push({ k: "ring", x: v.x, y: v.y, r: 60, t: 0.5, T: 0.5, c: TEAM_COL[v.team] });
      if (v.isPlayer) addText(v.x, v.y - 50, "倒された…", "#ff6a5a", 1.5, 18);
      if (src.isPlayer) addText(v.x, v.y - 50, "撃破！", "#ffd24a", 1.2, 20);
    }
  }
  // HSを出したとき：技の名前の帯が画面を横切る（自分と味方・敵で色を変える）
  function hsCutIn(u) {
    const el = $("#hs-cut"); if (!el || !B) return;
    const side = u.team === 0 ? "ally" : "foe";
    if (!u.isPlayer && el.classList.contains("show")) return; // 重なるときは自分を優先
    el.className = "hs-cut " + side;
    el.innerHTML = '<div class="hc-ava">' + PS.avatarHtml(u.ch, 46) + '</div><div class="hc-txt"><small>' + esc(u.name) + (u.isPlayer ? "" : u.team === 0 ? "（味方）" : "（敵）") + "</small><b>" + esc(u.ch.hs.name) + "</b></div>";
    void el.offsetWidth; el.classList.add("show");
    clearTimeout(hsCutIn.t); hsCutIn.t = setTimeout(() => el.classList.remove("show"), 1100);
  }
  function addText(x, y, s, c, t, size) { B.texts.push({ x, y, s: String(s), c, t: t || 0.7, T: t || 0.7, size: size || 15 }); }

  // ---------- 移動・当たり ----------
  function collideWalls(u) {
    u.x = clamp(u.x, u.r, W - u.r); u.y = clamp(u.y, u.r, H - u.r);
    let hit = false;
    WALLS.forEach((w) => {
      const cx = clamp(u.x, w.x, w.x + w.w), cy = clamp(u.y, w.y, w.y + w.h);
      const dx = u.x - cx, dy = u.y - cy, d = Math.hypot(dx, dy);
      if (d < u.r) {
        hit = true;
        if (d > 0.001) { u.x = cx + dx / d * u.r; u.y = cy + dy / d * u.r; }
        else { // 中心が壁の中：一番近い辺へ押し出す
          const opts = [[w.x - u.r, u.y], [w.x + w.w + u.r, u.y], [u.x, w.y - u.r], [u.x, w.y + w.h + u.r]];
          opts.sort((a, b) => Math.hypot(a[0] - u.x, a[1] - u.y) - Math.hypot(b[0] - u.x, b[1] - u.y));
          u.x = opts[0][0]; u.y = opts[0][1];
        }
      }
    });
    return hit;
  }
  const inWall = (x, y) => WALLS.some((w) => x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h);
  function speedOf(u) { return u.spd * (1 + (u.fx.speed[1] > 0 ? u.fx.speed[0] : 0)); }
  function moveUnit(u, mx, my, dt) {
    if (!mx && !my) return;
    const s = speedOf(u);
    u.x += mx * s * dt; u.y += my * s * dt;
    u.dir = Math.atan2(my, mx);
  }

  function updateUnit(u, dt) {
    for (const k of ["guard", "buff", "speed"]) if (u.fx[k][1] > 0) u.fx[k][1] -= dt;
    if (u.fx.stun > 0) u.fx.stun -= dt;
    if (u.fx.invuln > 0) u.fx.invuln -= dt;
    u.atkCd -= dt; u.haCd -= dt;
    // HSのゲージ：時間でたまる。自分のチームのエリア（取った拠点のまわり）にいると2倍
    if (u.alive && u.hsG < 1) { u.inArea = inOwnArea(u); u.hsG = Math.min(1, u.hsG + dt / Math.max(1, u.ch.hs.cooldown) * (u.inArea ? AREA_BOOST : 1)); }
    u.cards.forEach((c) => { if (c) c.cd -= dt; });
    if (!u.alive) {
      u.respawn -= dt;
      if (u.respawn <= 0) { u.alive = true; u.hp = u.maxHp; placeAtBase(u); u.fx = { guard: [0, 0], buff: [0, 0], speed: [0, 0], stun: 0, invuln: 1.5 }; }
      return;
    }
    // 陣地で回復
    const b = BASES[u.team];
    if (Math.hypot(u.x - b.x, u.y - b.y) < b.r && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.15 * dt);
    if (u.rapid) { // 連打の途中は動けない
      const R = u.rapid; R.t -= dt;
      if (R.t <= 0) {
        R.t = PS.RAPID_GAP; R.left--;
        enemiesOf(u).forEach((v) => { if (inArc(u, v, R.r, R.arc)) hurt(u, v, R.p, R.el); });
        B.effects.push({ k: "arc", x: u.x, y: u.y, a: u.dir + (Math.random() - 0.5) * 0.3, arc: R.arc, r: R.r, t: 0.1, T: 0.1, c: u.ch.color });
        if (R.left <= 0) u.rapid = null;
      }
      return;
    }
    if (u.dash) {
      const step = Math.min(u.dash.left, u.dash.spd * dt);
      u.x += Math.cos(u.dash.a) * step; u.y += Math.sin(u.dash.a) * step; u.dash.left -= step;
      if (u.dash.p > 0) enemiesOf(u).forEach((v) => { if (!u.dash.hit.has(v) && dist(u, v) < u.r + v.r + 14) { u.dash.hit.add(v); hurt(u, v, u.dash.p, u.dash.el); } });
      if (collideWalls(u) || u.dash.left <= 0) u.dash = null;
      return;
    }
    if (u.fx.stun > 0) return;
    if (u.isPlayer) {
      let mx = input.mx, my = input.my;
      if (!mx && !my) [mx, my] = keyMove();
      if (B.v3d) { // 3D：画面の上＝カメラの向き
        const yw = B.camYaw || 0, c = Math.cos(yw), sn = Math.sin(yw);
        [mx, my] = [-my * c - mx * sn, -my * sn + mx * c];
      } else if (portrait) [mx, my] = [-my, mx]; // 縦画面の2D：画面の上＝敵の陣地のほう
      const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
      moveUnit(u, mx, my, dt);
      // 止まっているときだけ、攻撃の範囲にいる敵を自動で攻撃する
      if (m < 0.05 && nearestEnemy(u, u.ch.attack.range + 22)) act(u, "attack");
    } else aiUpdate(u, dt);
    collideWalls(u);
  }

  // ---------- CPU ----------
  function goalPoint(u) {
    const pts = B.points;
    const mine = (p) => p.owner === u.team && Math.abs(p.prog) >= 100;
    const order = pts.slice().sort((a, b) => Math.abs(a.x - BASES[u.team].x) - Math.abs(b.x - BASES[u.team].x)); // 自陣に近い順
    const need = order.filter((p) => !mine(p));
    if (need.length) {
      // 役割で分ける：スロット0は近い所、1は真ん中、2は遠い所をねらいやすい
      const i = Math.min(u.slot, need.length - 1);
      return Math.random() < 0.15 ? need[Math.floor(Math.random() * need.length)] : need[i];
    }
    // 全部持っているなら、敵が近い拠点を守る
    let best = order[1] || order[0], bd = 1e9;
    order.forEach((p) => enemiesOf(u).forEach((e) => { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; best = p; } }));
    return best;
  }
  function aiWants(u, eff, tgt, d) {
    const hpR = u.hp / u.maxHp, t = eff.type, r = num(eff.range, 100);
    switch (t) {
      case "melee": case "spin": case "stun": case "rapid": return tgt && d <= r + tgt.r;
      case "break": return tgt && d <= r + tgt.r && (tgt.fx.guard[1] > 0 || Math.random() < 0.3);
      case "shot": return tgt && d <= r * 0.9;
      case "dash": return tgt && d <= r + 30 && d > 40;
      case "backstep": return tgt && d < 90 && u.ch.attack.type === "shot";
      case "heal": return hpR < 0.5 || (eff.target === "ally" && alliesOf(u).some((v) => v !== u && v.hp / v.maxHp < 0.45 && dist(u, v) <= r));
      case "guard": return tgt && d < 200 && (hpR < 0.75 || eff.target === "ally");
      case "buff": return tgt && d < 260;
      case "speed": return !tgt || hpR < 0.3;
    }
    return false;
  }
  function aiUpdate(u, dt) {
    const A = u.ai;
    A.t -= dt; A.haT = (A.haT || 0) - dt;
    if (A.t <= 0) {
      A.t = 0.25 + Math.random() * 0.15;
      const look = Math.max(280, u.ch.attack.range + 90);
      A.target = nearestEnemy(u, look);
      if (A.hitBy && A.hitBy.alive && dist(u, A.hitBy) < look + 120) A.target = A.hitBy;
      A.hitBy = null;
      if (!A.goal || Math.random() < 0.08 || (A.goal.owner === u.team && Math.abs(A.goal.prog) >= 100 && Math.random() < 0.5)) {
        A.goal = goalPoint(u); A.ox = (Math.random() - 0.5) * 80; A.oy = (Math.random() - 0.5) * 80;
      }
    }
    const hpR = u.hp / u.maxHp, tgt = A.target && A.target.alive ? A.target : null;
    const d = tgt ? dist(u, tgt) : 1e9;
    // 技とカード
    if (Math.random() < 0.5) {
      if (aiWants(u, u.ch.hs, tgt, d)) act(u, "hs");
      else if ((A.haT || 0) <= 0 && aiWants(u, u.ch.ha, tgt, d)) { if (act(u, "ha")) A.haT = 0.9 + Math.random() * 0.8; } // CPU は人の長押しくらいの間をあける
      else u.cards.forEach((c, i) => { if (c && c.cd <= 0 && aiWants(u, c.card.ability, tgt, d)) act(u, "card", i); });
    }
    if (u.dash || u.rapid) return;
    let gx, gy, stopAt = 6;
    const ranged = u.ch.attack.type === "shot", ar = u.ch.attack.range;
    if (hpR < 0.25 && u.ch.role !== "タンク") { gx = BASES[u.team].x; gy = BASES[u.team].y; }
    else if (tgt) {
      const want = ranged ? ar * 0.7 : ar * 0.6;
      const a = Math.atan2(u.y - tgt.y, u.x - tgt.x);
      if (ranged && d < ar * 0.45) { gx = u.x + Math.cos(a) * 120; gy = u.y + Math.sin(a) * 120; }
      else { gx = tgt.x + Math.cos(a) * want; gy = tgt.y + Math.sin(a) * want; }
      // 範囲に入ったら止まって攻撃（ガンナーは近づかれすぎたら下がる）
      if (d <= ar + tgt.r && !(ranged && d < ar * 0.45)) { u.dir = Math.atan2(tgt.y - u.y, tgt.x - u.x); act(u, "attack"); A.lx = u.x; A.ly = u.y; return; }
      stopAt = 10;
    } else { gx = A.goal.x + A.ox; gy = A.goal.y + A.oy; stopAt = 20; }
    let dx = gx - u.x, dy = gy - u.y; const dd = Math.hypot(dx, dy);
    if (dd > stopAt) {
      dx /= dd; dy /= dd;
      // 前に壁があれば横へ回りこむ
      const ahX = u.x + dx * 40, ahY = u.y + dy * 40;
      if (inWall(ahX, ahY) || A.sideT > 0) {
        if (A.sideT <= 0) { A.side = Math.random() < 0.5 ? 1 : -1; A.sideT = 0.6; }
        const sx = -dy * A.side, sy = dx * A.side; dx = dx * 0.3 + sx; dy = dy * 0.3 + sy;
        const m = Math.hypot(dx, dy); dx /= m; dy /= m;
      }
      A.sideT -= dt;
      const keepDir = tgt && d <= ar + 60;
      const sd = u.dir;
      moveUnit(u, dx, dy, dt);
      if (keepDir) u.dir = sd;
      // 動けていないときは向きを変える
      A.stuck = Math.hypot(u.x - A.lx, u.y - A.ly) < speedOf(u) * dt * 0.3 ? A.stuck + dt : 0;
      if (A.stuck > 0.5) { A.side = -A.side || 1; A.sideT = 0.8; A.stuck = 0; }
    }
    A.lx = u.x; A.ly = u.y;
  }

  // ---------- 弾・拠点・時間 ----------
  function updateBullets(dt) {
    B.bullets = B.bullets.filter((b) => {
      const step = Math.hypot(b.vx, b.vy) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.left -= step;
      if (b.left <= 0 || inWall(b.x, b.y) || b.x < 0 || b.y < 0 || b.x > W || b.y > H) return false;
      for (const v of B.units) {
        if (!v.alive || v.team === b.team || b.hit.has(v)) continue;
        if (Math.hypot(v.x - b.x, v.y - b.y) < v.r + 6) { b.hit.add(v); hurt(b.src, v, b.p, b.el); if (!b.pierce) return false; }
      }
      return true;
    });
  }
  function updatePoints(dt) {
    B.points.forEach((p) => {
      const inside = [0, 0];
      B.units.forEach((u) => { if (u.alive && Math.hypot(u.x - p.x, u.y - p.y) < PT_R) inside[u.team] += u.ch.capture || 1; });
      if (inside[0] && inside[1]) { p.contested = true; p.mult = 0; return; }
      p.contested = false;
      const team = inside[0] ? 0 : inside[1] ? 1 : -1;
      p.mult = team < 0 ? 0 : inside[team]; p.capTeam = team;
      if (team < 0) return;
      const sign = team === 0 ? 1 : -1, rate = 32 * inside[team];
      const before = p.prog;
      p.prog = clamp(p.prog + sign * rate * dt, -100, 100);
      if (Math.abs(p.prog) >= 100 && p.owner !== team) {
        p.owner = team; B.effects.push({ k: "ring", x: p.x, y: p.y, r: PT_R + 20, t: 0.6, T: 0.6, c: TEAM_COL[team] });
        B.units.forEach((u) => { if (u.alive && u.team === team && Math.hypot(u.x - p.x, u.y - p.y) < PT_R) u.capt++; });
        if (team === 0) flash("拠点" + p.id + "を取った！", "#6fc0ff"); else flash("拠点" + p.id + "を取られた！", "#ff8a7a");
      }
      if (p.owner >= 0 && p.owner !== team && Math.sign(p.prog) !== (p.owner === 0 ? 1 : -1) && before !== p.prog) p.owner = -1; // 0を越えたら中立
    });
    B.points.forEach((p) => { if (p.owner >= 0) B.hold[p.owner] += dt; });
  }
  let flashT = 0;
  function flash(s, c) { const m = $("#center-msg"); m.innerHTML = '<span style="font-size:24px;color:' + c + '">' + esc(s) + "</span>"; flashT = 1.4; }
  const owned = (t) => B.points.filter((p) => p.owner === t).length;

  function step(dt) {
    if (B.start > 0) {
      B.start -= dt;
      $("#center-msg").innerHTML = B.start > 0 ? Math.ceil(B.start) + "<small>READY</small>" : "GO!";
      if (B.start <= 0) flashT = 0.7;
      return;
    }
    B.time -= dt;
    B.units.forEach((u) => updateUnit(u, dt));
    // 味方同士・敵同士で少し押し合う
    for (let i = 0; i < B.units.length; i++) for (let j = i + 1; j < B.units.length; j++) {
      const a = B.units[i], b = B.units[j]; if (!a.alive || !b.alive || a.dash || b.dash) continue;
      const d = dist(a, b), m = a.r + b.r;
      if (d < m && d > 0.01) { const push = (m - d) / 2, nx = (a.x - b.x) / d, ny = (a.y - b.y) / d; a.x += nx * push; a.y += ny * push; b.x -= nx * push; b.y -= ny * push; collideWalls(a); collideWalls(b); }
    }
    updateBullets(dt);
    updatePoints(dt);
    B.effects = B.effects.filter((e) => (e.t -= dt) > 0);
    B.texts = B.texts.filter((t) => { t.t -= dt; t.dy = (t.dy || 0) - 30 * dt; return t.t > 0; });
    if (flashT > 0) { flashT -= dt; if (flashT <= 0) $("#center-msg").innerHTML = ""; }
    if (B.time <= 0) endBattle();
  }

  function endBattle() {
    B.over = true; B.time = 0;
    const o0 = owned(0), o1 = owned(1);
    let res = o0 > o1 ? 0 : o1 > o0 ? 1 : B.hold[0] > B.hold[1] + 0.5 ? 0 : B.hold[1] > B.hold[0] + 0.5 ? 1 : -1;
    $("#center-msg").innerHTML = "FINISH!";
    setTimeout(() => showResult(res, o0, o1), 1400);
  }
  function showResult(res, o0, o1) {
    cancelAnimationFrame(raf);
    const t = $("#rs-title");
    t.textContent = res === 0 ? "勝利！" : res === 1 ? "敗北…" : "引き分け"; t.className = res === 0 ? "win" : res === 1 ? "lose" : "draw";
    $("#rs-sub").textContent = "拠点 " + o0 + " 対 " + o1 + "（持っていた時間 " + Math.round(B.hold[0]) + "秒 対 " + Math.round(B.hold[1]) + "秒）";
    // ほうび：コインとランクの経験値
    const p = player(), coin = res === 0 ? 150 : res === 1 ? 80 : 100, xp = res === 0 ? 100 : res === 1 ? 40 : 60;
    p.coin += coin; p.xp += xp; if (res === 0) p.win++; else if (res === 1) p.lose++; else p.draw++;
    let up = false; while (p.xp >= needXp(p.rank)) { p.xp -= needXp(p.rank); p.rank++; up = true; }
    savePlayer(p);
    $("#rs-sub").insertAdjacentHTML("beforeend", "<br>コイン +" + coin + "　経験値 +" + xp + (up ? "　<b>RANK UP！ → " + p.rank + "</b>" : ""));
    $("#rs-table").innerHTML = "<tr><th>チーム</th><th>キャラ</th><th>撃破</th><th>倒された</th><th>拠点</th><th>ダメージ</th></tr>" +
      B.units.map((u) => '<tr class="' + (u.isPlayer ? "me" : "") + '"><td class="' + (u.team ? "tr" : "tb") + '">' + (u.team ? "赤" : "青") + "</td><td>" + esc(u.name) + (u.isPlayer ? "（あなた）" : "") +
        "</td><td>" + u.kills + "</td><td>" + u.deaths + "</td><td>" + u.capt + "</td><td>" + u.dmg + "</td></tr>").join("");
    $("#center-msg").innerHTML = "";
    go("result");
  }
  $("#rs-again").addEventListener("click", () => startBattle());
  $("#rs-back").addEventListener("click", () => go("main"));

  // ---------- 描画 ----------
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
    portrait = cv.clientHeight > cv.clientWidth;
    const rotMini = portrait || (B && B.v3d);
    if (rotMini) { mini.width = 168; mini.height = 300; } else { mini.width = 300; mini.height = 168; }
    mini.classList.toggle("tall", !!rotMini);
    if (B && B.v3d && window.PS3D) PS3D.resize(cv.clientWidth, cv.clientHeight);
  }
  let portrait = false, ROT = 0;
  addEventListener("resize", () => { if (current === "battle") resize(); });
  // 文字や体力バーは、ステージを回していても画面に対してまっすぐ描く
  function upright(x, y, fn) { ctx.save(); ctx.translate(x, y); ctx.rotate(-ROT); fn(); ctx.restore(); }

  const imgCache = {};
  function imageOf(src) { if (!imgCache[src]) { const im = new Image(); im.src = src; imgCache[src] = im; } return imgCache[src]; }
  function hpBar(x, y, w, ratio, col) {
    ctx.fillStyle = "#000a"; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 7);
    ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * clamp(ratio, 0, 1), 5);
  }
  function draw3d(dt) {
    if (B.preview) B.preview.dir = previewDir(B.me, B.preview.eff) + (B.preview.back ? Math.PI : 0);
    PS3D.render(B, dt);
    const dpr = cv.width / Math.max(1, cv.clientWidth), w = cv.clientWidth, h = cv.clientHeight;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    B.units.forEach((u) => {
      if (!u.alive) return;
      const q = PS3D.project(u.x, u.y, 2.9, w, h); if (!q.on) return;
      const sc = clamp(14 / q.d, 0.6, 1.3);
      ctx.save(); ctx.translate(q.x, q.y); ctx.scale(sc, sc);
      if (u.fx.stun > 0) { ctx.fillStyle = "#ffe066"; ctx.font = "16px sans-serif"; ctx.fillText("★", Math.cos(performance.now() / 150) * 16, -26); }
      const E = PS.ELEMENTS[u.element], er = u.isPlayer ? 11 : 8, ex = -25 - 4 - er, ey = -4;
      ctx.fillStyle = E.color; ctx.strokeStyle = "#000a"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = u.element === "none" ? "#333" : "#fff"; ctx.font = "900 " + (er + 3) + "px sans-serif"; ctx.fillText(E.label, ex, ey + 1);
      hpBar(0, 0, 50, u.hp / u.maxHp, u.team === 0 ? (u.isPlayer ? "#7ef08a" : "#5fb0ff") : "#ff6060");
      ctx.fillStyle = "#fff"; ctx.font = "700 12px sans-serif"; ctx.lineWidth = 3; ctx.strokeStyle = "#000a"; ctx.strokeText(u.name, 0, -10); ctx.fillText(u.name, 0, -10);
      ctx.restore();
    });
    B.points.forEach((p) => {
      const s = p.contested ? "取り合い中" : p.mult > 1 && (Math.abs(p.prog) < 100 || p.owner !== p.capTeam) ? "×" + p.mult : "";
      if (!s) return; const q = PS3D.project(p.x, p.y, 0.3, w, h); if (!q.on) return;
      ctx.font = "900 " + (p.contested ? 16 : 22) + "px sans-serif"; ctx.lineWidth = 4; ctx.strokeStyle = "#000";
      ctx.strokeText(s, q.x, q.y); ctx.fillStyle = p.contested ? "#ffe066" : TEAM_COL[p.capTeam]; ctx.fillText(s, q.x, q.y);
    });
    B.texts.forEach((t) => {
      const q = PS3D.project(t.x, t.y, 2.4, w, h); if (!q.on) return;
      ctx.globalAlpha = clamp(t.t / t.T * 1.5, 0, 1); ctx.font = "900 " + t.size + "px sans-serif"; ctx.lineWidth = 4; ctx.strokeStyle = "#000";
      ctx.strokeText(t.s, q.x, q.y + (t.dy || 0)); ctx.fillStyle = t.c; ctx.fillText(t.s, q.x, q.y + (t.dy || 0));
    });
    ctx.globalAlpha = 1;
    drawMini();
    drawHud();
  }
  function draw() {
    const cw = cv.width, chh = cv.height, me = B.me;
    ROT = portrait ? -Math.PI / 2 : 0;
    const s = portrait ? Math.min(cw / 620, chh / 1000) : Math.min(cw / 1000, chh / 560);
    const vw = (portrait ? chh : cw) / s, vh = (portrait ? cw : chh) / s; // ステージの x・y 方向に見える広さ
    const fx = me.alive ? me.x : BASES[0].x, fy = me.alive ? me.y : BASES[0].y;
    const cam = B.cam;
    // 縦画面は下にカードバーがあるので、その分だけ見る位置を上にずらす（画面の下＝ステージの x が小さい側）
    const barW = portrait ? 125 * (cv.width / Math.max(1, cv.clientWidth)) / s : 0;
    cam.x += ((vw - barW >= W ? W / 2 - barW / 2 : clamp(fx - barW / 2, vw / 2 - barW, W - vw / 2)) - cam.x) * 0.2;
    cam.y += ((vh >= H ? H / 2 : clamp(fy, vh / 2, H - vh / 2)) - cam.y) * 0.2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#070b12"; ctx.fillRect(0, 0, cw, chh);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.translate(cw / 2, chh / 2); ctx.scale(s, s); ctx.rotate(ROT); ctx.translate(-cam.x, -cam.y);
    // 床
    ctx.fillStyle = "#1b2a38"; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#ffffff0d"; ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 100) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 100) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = "#ffffff30"; ctx.lineWidth = 6; ctx.strokeRect(0, 0, W, H);
    // 陣地
    BASES.forEach((b, i) => { ctx.fillStyle = TEAM_COL[i] + "26"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = TEAM_COL[i] + "88"; ctx.lineWidth = 3; ctx.stroke(); });
    // エリア（取った拠点のまわり）
    B.points.forEach((p) => { if (p.owner < 0) return; ctx.fillStyle = TEAM_COL[p.owner] + "14"; ctx.strokeStyle = TEAM_COL[p.owner] + "55"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, AREA_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
    // 拠点
    B.points.forEach((p) => {
      ctx.fillStyle = p.owner >= 0 ? TEAM_COL[p.owner] + "40" : "#ffffff14";
      ctx.beginPath(); ctx.arc(p.x, p.y, PT_R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = p.contested ? "#ffe066" : "#ffffff55"; ctx.lineWidth = 3; ctx.setLineDash([12, 8]); ctx.stroke(); ctx.setLineDash([]);
      if (p.prog) { ctx.strokeStyle = TEAM_COL[p.prog > 0 ? 0 : 1]; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(p.x, p.y, PT_R - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.abs(p.prog) / 100); ctx.stroke(); }
      ctx.fillStyle = "#ffffffcc"; ctx.font = "900 44px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; upright(p.x, p.y, () => ctx.fillText(p.id, 0, 0));
    });
    // 壁
    WALLS.forEach((w) => { ctx.fillStyle = "#0d151f"; ctx.fillRect(w.x + 4, w.y + 6, w.w, w.h); ctx.fillStyle = "#4a5d73"; ctx.fillRect(w.x, w.y, w.w, w.h); ctx.fillStyle = "#5f7690"; ctx.fillRect(w.x, w.y, w.w, 8); });
    // 効果
    B.effects.forEach((e) => {
      const k = e.t / e.T; ctx.globalAlpha = k;
      if (e.k === "arc") { ctx.fillStyle = e.c + "aa"; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, e.r, e.a - e.arc / 2, e.a + e.arc / 2); ctx.closePath(); ctx.fill(); }
      else { ctx.strokeStyle = e.c; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (e.fill ? 1 : 1.1 - k * 0.1), 0, Math.PI * 2); ctx.stroke(); if (e.fill) { ctx.fillStyle = e.c + "33"; ctx.fill(); } }
      ctx.globalAlpha = 1;
    });
    // 押さえているカードの範囲
    const pv = B.preview;
    if (pv && me.alive) {
      const a = previewDir(me, pv.eff) + (pv.back ? Math.PI : 0);
      ctx.fillStyle = pv.armed ? "#ffd24a66" : pv.sup ? "#7ef08a40" : "#ffe06640"; ctx.strokeStyle = pv.armed ? "#ffd24a" : "#ffe066aa"; ctx.lineWidth = 3;
      ctx.beginPath();
      if (pv.k === "arc") { ctx.moveTo(me.x, me.y); ctx.arc(me.x, me.y, pv.r, a - pv.arc / 2, a + pv.arc / 2); ctx.closePath(); }
      else if (pv.k === "circle") ctx.arc(me.x, me.y, pv.r, 0, Math.PI * 2);
      else { ctx.save(); ctx.translate(me.x, me.y); ctx.rotate(a); ctx.rect(0, -pv.w / 2, pv.r, pv.w); ctx.restore(); }
      ctx.fill(); ctx.stroke();
    }
    // 拠点を取っている人数（多いほど速い）
    B.points.forEach((p) => {
      if (p.mult > 1 && Math.abs(p.prog) < 100 || p.mult > 1 && p.owner !== p.capTeam) { ctx.fillStyle = TEAM_COL[p.capTeam]; ctx.font = "900 26px sans-serif"; ctx.textAlign = "center"; upright(p.x, p.y + 48, () => ctx.fillText("×" + p.mult, 0, 0)); }
      if (p.contested) { ctx.fillStyle = "#ffe066"; ctx.font = "900 20px sans-serif"; ctx.textAlign = "center"; upright(p.x, p.y - 46, () => ctx.fillText("取り合い中", 0, 0)); }
    });
    // キャラ
    B.units.forEach((u) => {
      if (!u.alive) return;
      const blink = (u.fx.invuln || 0) > 0 && Math.floor(performance.now() / 80) % 2;
      ctx.globalAlpha = blink ? 0.5 : 1;
      upright(u.x, u.y, () => { ctx.fillStyle = "#0006"; ctx.beginPath(); ctx.ellipse(0, 16, 22, 9, 0, 0, Math.PI * 2); ctx.fill(); });
      if (u.isPlayer) { ctx.strokeStyle = "#ffd24a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(u.x, u.y, u.r + 9, 0, Math.PI * 2); ctx.stroke(); }
      if (u.isPlayer) { ctx.strokeStyle = "#5fe08a88"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(u.x, u.y, u.ch.attack.range + 22, 0, Math.PI * 2); ctx.stroke(); } // 攻撃の範囲
      if (u.fx.guard[1] > 0) { ctx.strokeStyle = "#8fd0ffaa"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(u.x, u.y, u.r + 5, 0, Math.PI * 2); ctx.stroke(); }
      // 向き
      ctx.fillStyle = TEAM_COL[u.team];
      ctx.beginPath(); ctx.moveTo(u.x + Math.cos(u.dir) * (u.r + 13), u.y + Math.sin(u.dir) * (u.r + 13));
      ctx.lineTo(u.x + Math.cos(u.dir + 0.5) * u.r, u.y + Math.sin(u.dir + 0.5) * u.r); ctx.lineTo(u.x + Math.cos(u.dir - 0.5) * u.r, u.y + Math.sin(u.dir - 0.5) * u.r); ctx.fill();
      ctx.fillStyle = u.ch.color; ctx.strokeStyle = TEAM_COL[u.team]; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(u.x, u.y, u.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const im = u.ch.image && imageOf(u.ch.image);
      if (im && im.complete && im.naturalWidth) { ctx.save(); ctx.beginPath(); ctx.arc(u.x, u.y, u.r - 2, 0, Math.PI * 2); ctx.clip(); ctx.translate(u.x, u.y); ctx.rotate(-ROT); ctx.drawImage(im, -u.r, -u.r, u.r * 2, u.r * 2); ctx.restore(); }
      else { ctx.fillStyle = "#fff"; ctx.font = "900 20px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; upright(u.x, u.y, () => ctx.fillText(u.name[0], 0, 1)); }
      upright(u.x, u.y, () => {
      if (u.fx.stun > 0) { ctx.fillStyle = "#ffe066"; ctx.font = "16px sans-serif"; ctx.fillText("★", Math.cos(performance.now() / 150) * 16, -30); }
      { // 名前と体力バーの左に、いまの属性
        const E = PS.ELEMENTS[u.element], er = u.isPlayer ? 11 : 8, ex = -25 - 4 - er, ey = -44;
        ctx.fillStyle = E.color; ctx.strokeStyle = "#000a"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = u.element === "none" ? "#333" : "#fff"; ctx.font = "900 " + (er + 3) + "px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(E.label, ex, ey + 1);
      }
      hpBar(0, -40, 50, u.hp / u.maxHp, u.team === 0 ? (u.isPlayer ? "#7ef08a" : "#5fb0ff") : "#ff6060");
      ctx.fillStyle = "#fff"; ctx.font = "700 12px sans-serif"; ctx.fillText(u.name, 0, -50);
      });
      ctx.globalAlpha = 1;
    });
    // 弾
    B.bullets.forEach((b) => {
      ctx.fillStyle = b.team === 0 ? "#bfe0ff" : "#ffc4c4"; ctx.strokeStyle = TEAM_COL[b.team]; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.big ? 9 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    // 数字
    ctx.textAlign = "center";
    B.texts.forEach((t) => { ctx.globalAlpha = clamp(t.t / t.T * 1.5, 0, 1); ctx.font = "900 " + t.size + "px sans-serif"; ctx.lineWidth = 4; ctx.strokeStyle = "#000"; upright(t.x, t.y, () => { ctx.strokeText(t.s, 0, t.dy || 0); ctx.fillStyle = t.c; ctx.fillText(t.s, 0, t.dy || 0); }); });
    ctx.globalAlpha = 1;
    drawMini();
    drawHud();
  }
  function drawMini() {
    // 縦画面では、ステージと同じく90度回す（青の陣地が下）
    const rot = portrait || B.v3d;
    const k = rot ? mini.height / W : mini.width / W;
    const P = (x, y) => (rot ? [y * k, (W - x) * k] : [x * k, y * k]);
    const rect = (x, y, w, h) => { if (rot) mctx.fillRect(y * k, (W - x - w) * k, h * k, w * k); else mctx.fillRect(x * k, y * k, w * k, h * k); };
    const dot = (x, y, r) => { const q = P(x, y); mctx.beginPath(); mctx.arc(q[0], q[1], r, 0, Math.PI * 2); mctx.fill(); };
    mctx.clearRect(0, 0, mini.width, mini.height);
    mctx.fillStyle = "#1b2a38cc"; mctx.fillRect(0, 0, mini.width, mini.height);
    mctx.fillStyle = "#4a5d73"; WALLS.forEach((w) => rect(w.x, w.y, w.w, w.h));
    B.points.forEach((p) => { mctx.fillStyle = p.owner >= 0 ? TEAM_COL[p.owner] : "#888"; dot(p.x, p.y, PT_R * k); });
    B.units.forEach((u) => { if (!u.alive) return; mctx.fillStyle = u.isPlayer ? "#ffd24a" : TEAM_COL[u.team]; dot(u.x, u.y, u.isPlayer ? 7 : 5); });
  }
  let hudCache = "";
  function drawHud() {
    const me = B.me, t = Math.max(0, Math.ceil(B.time));
    const key = t + "|" + owned(0) + "|" + owned(1) + "|" + B.points.map((p) => p.owner).join();
    if (key !== hudCache) {
      hudCache = key;
      $("#timer").textContent = Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
      $("#sc-blue").textContent = owned(0); $("#sc-red").textContent = owned(1);
      $("#pt-row").innerHTML = B.points.map((p) => '<span style="background:' + (p.owner >= 0 ? TEAM_COL[p.owner] : "#555") + '">' + p.id + "</span>").join("");
    }
    $("#me-name").textContent = me.name + "（" + me.ch.role + "）";
    $("#me-hp").style.width = (me.hp / me.maxHp * 100) + "%";
    $("#me-hptext").textContent = me.alive ? Math.ceil(me.hp) + " / " + me.maxHp : "復活まで " + Math.ceil(me.respawn) + "秒";
    const setCd = (el, cd, max) => { if (!el) return; el.style.setProperty("--cd", cd > 0 ? clamp(cd / max, 0, 1) : 0); const sEl = el.querySelector("s"); if (sEl) sEl.textContent = cd > 0 ? Math.ceil(cd) : ""; };
    // 長押し HA の案内（移動エリアを触っている間、指の上に出す）
    if (joyId !== null) {
      haHint.classList.remove("hidden");
      haHint.style.left = jx + "px"; haHint.style.top = (jy - 74) + "px";
      haHint.textContent = "長押し：" + me.ch.ha.name;
      haHint.classList.remove("cd");
    } else haHint.classList.add("hidden");
    const hsK = clamp(me.hsG, 0, 1);
    const g = $("#hsg"); g.style.setProperty("--g", hsK); g.classList.toggle("ready", hsK >= 1); g.classList.toggle("boost", hsK < 1 && !!me.inArea && me.alive);
    $("#hsg-cd").textContent = hsK >= 1 ? "" : Math.floor(hsK * 100) + "%";
    me.cards.forEach((c, i) => {
      if (!c) return; const el = document.querySelector('[data-cardslot="' + i + '"]'); if (!el) return;
      el.style.setProperty("--cd", c.cd > 0 ? clamp(c.cd / c.card.ability.cooldown, 0, 1) : 0);
      el.classList.toggle("ready", c.cd <= 0); el.querySelector("s").textContent = c.cd > 0 ? Math.ceil(c.cd) : "";
    });
    if (!me.alive && !B.over && flashT <= 0) $("#center-msg").innerHTML = '<span style="font-size:22px">復活まで ' + Math.ceil(me.respawn) + '秒</span><small>陣地から出なおします</small>';
    else if (me.alive && flashT <= 0 && B.start <= 0 && !B.over && $("#center-msg").innerHTML) $("#center-msg").innerHTML = "";
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (!B) return;
    if (!B.paused && !B.over) { updateHold(dt); step(dt); }
    if (B.v3d) draw3d(dt); else draw();
  }

  // ---------- はじめに ----------
  cleanDeck();
  go("main");
  if (window.TTAnnounce) window.TTAnnounce.checkAndShow();
})();
