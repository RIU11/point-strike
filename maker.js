// キャラ・カード作成ページ
(function () {
  "use strict";
  const { esc, num, store } = PS;
  const $ = (s) => document.querySelector(s);

  // タブ
  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("on", x === b));
    document.querySelectorAll(".mk-tab").forEach((x) => x.classList.toggle("on", x.id === "tab-" + b.dataset.tab));
  }));

  // 能力の入力欄を作る（HS・HA・カードで共通）
  function abilityFields(box, prefix, withName) {
    box.insertAdjacentHTML("beforeend",
      (withName ? '<label class="wide">技の名前<input name="' + prefix + 'name" maxlength="20" placeholder="例：炎の一閃"></label>' : "") +
      '<label class="wide">能力の種類<select name="' + prefix + 'type">' + Object.keys(PS.CATS).map((cat) => '<optgroup label="' + PS.CATS[cat] + '">' +
        Object.keys(PS.TYPES).filter((k) => PS.TYPES[k].cat === cat).map((k) => '<option value="' + k + '">' + PS.TYPES[k].short + "：" + PS.TYPES[k].label + "</option>").join("") + "</optgroup>").join("") + "</select></label>" +
      '<label data-f="power">威力<input name="' + prefix + 'power" type="number" value="2" step="0.05"></label>' +
      '<label data-f="range">範囲<input name="' + prefix + 'range" type="number" value="120" step="5"></label>' +
      '<label data-f="duration">秒数<input name="' + prefix + 'duration" type="number" value="4" step="0.5"></label>' +
      '<label data-f="count">数（弾・連打の回数）<input name="' + prefix + 'count" type="number" value="1" min="1" max="15" step="1"></label>' +
      '<label data-f="target">対象<select name="' + prefix + 'target"><option value="self">自分</option><option value="ally">自分と味方</option></select></label>' +
      '<label>クールタイム（秒）<input name="' + prefix + 'cooldown" type="number" value="10" min="0.5" step="0.5"></label>' +
      '<p class="wide hint" data-hint="' + prefix + '"></p><p class="wide autodesc" data-desc="' + prefix + '"></p>');
    // 種類を選んだら、使い直せるまでの時間をその種類の目安にする（あとで手で変えられる）
    const sel = box.querySelector('[name="' + prefix + 'type"]');
    sel.addEventListener("change", () => {
      const T = PS.TYPES[sel.value], f = sel.form; if (!T || !f) return;
      f[prefix + "cooldown"].value = T.cd;
      if (sel.value === "rapid") { f[prefix + "count"].value = 5; f[prefix + "power"].value = 0.5; f[prefix + "range"].value = 90; }
      if (sel.value === "break") { f[prefix + "power"].value = 1.8; f[prefix + "range"].value = 90; }
    });
  }
  function readAbility(f, p) {
    const t = f[p + "type"].value, fl = PS.TYPES[t].f, a = { type: t, cooldown: num(f[p + "cooldown"].value, 10) };
    if (fl.includes("power")) a.power = num(f[p + "power"].value, 1);
    if (fl.includes("range")) a.range = num(f[p + "range"].value, 100);
    if (fl.includes("duration")) a.duration = num(f[p + "duration"].value, 3);
    if (fl.includes("count")) a.count = num(f[p + "count"].value, 1);
    if (fl.includes("target")) a.target = f[p + "target"].value;
    if (f[p + "name"] && f[p + "name"].value.trim()) a.name = f[p + "name"].value.trim();
    const c = PS.cleanAbility(Object.assign({}, a, { desc: "" }));
    c.desc = PS.autoDesc(c); // 説明文は設定から作る（説明と動きが必ず一致する）
    return c;
  }
  function fillAbility(f, p, a) {
    f[p + "type"].value = a.type; f[p + "power"].value = a.power != null ? a.power : 1; f[p + "range"].value = a.range != null ? a.range : 100;
    f[p + "duration"].value = a.duration != null ? a.duration : 3; f[p + "count"].value = a.count || 1; f[p + "target"].value = a.target || "self";
    f[p + "cooldown"].value = a.cooldown || 10; if (f[p + "name"]) f[p + "name"].value = a.name || "";
  }
  function syncAbility(f, p) {
    const t = f[p + "type"].value;
    f.querySelectorAll('[name^="' + p + '"]').forEach((el) => { const l = el.closest("[data-f]"); if (l) l.classList.toggle("hidden", !PS.TYPES[t].f.includes(l.dataset.f)); });
    f.querySelector('[data-hint="' + p + '"]').textContent = PS.FIELD_HINT[t] || PS.DEFAULT_HINT;
    f.querySelector('[data-desc="' + p + '"]').textContent = "→ " + readAbility(f, p).desc;
  }
  function readImageInput(f, key, w, h, done) {
    f.imagefile.addEventListener("change", async () => {
      const file = f.imagefile.files[0]; if (!file) return;
      try { images[key] = await PS.readImage(file, w, h); done(); } catch (e) { alert("画像を読みこめませんでした"); }
    });
  }
  const images = { char: "", card: "" };
  document.querySelectorAll("[data-clearimg]").forEach((b) => b.addEventListener("click", () => {
    const f = document.getElementById(b.dataset.clearimg); f.imagefile.value = "";
    if (f.id === "cf") { images.char = ""; previewChar(); } else { images.card = ""; previewCard(); }
  }));

  // 保存のあとに、会話に貼る文を出す
  function share(text) {
    $("#share-text").value = text; $("#share").classList.remove("hidden");
    copy(text);
  }
  function copy(text) {
    const ok = () => { $("#share-copy").textContent = "コピーしました"; setTimeout(() => { $("#share-copy").textContent = "もう一度コピー"; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, () => fallback());
    else fallback();
    function fallback() { const t = $("#share-text"); t.focus(); t.select(); try { document.execCommand("copy"); ok(); } catch (e) { /* 手でコピーしてもらう */ } }
  }
  $("#share-copy").addEventListener("click", () => copy($("#share-text").value));
  $("#share-close").addEventListener("click", () => $("#share").classList.add("hidden"));
  const noImg = (o) => Object.assign({}, o, { image: o.image ? "（画像あり）" : "" });
  function saveList(key, list) {
    if (!store.set(key, list)) { alert("保存できませんでした。画像が大きすぎるか、ブラウザの保存領域がいっぱいです。"); return false; }
    return true;
  }

  // ======================= キャラ =======================
  const cf = $("#cf");
  cf.role.innerHTML = PS.ROLES.map((r) => "<option>" + r + "</option>").join("");
  abilityFields($("#hs-box"), "hs", true);
  abilityFields($("#ha-box"), "ha", true);
  // HS はゲージ式：時間の欄は「ゲージがたまる時間」
  { const l = $("#hs-box").querySelector('[name="hscooldown"]').closest("label"); l.firstChild.textContent = "ゲージがたまる時間（秒・エリアでは2倍の速さ）"; }
  // HA はクールタイムなし：時間の欄を隠し、回復・妨害は選べなくする
  { const hb = $("#ha-box"), cd = hb.querySelector('[name="hacooldown"]'); cd.closest("label").classList.add("hidden");
    PS.HA_NG.forEach((t) => { const o = hb.querySelector('[name="hatype"] option[value="' + t + '"]'); if (o) o.remove(); });
    hb.insertAdjacentHTML("beforeend", '<p class="wide hint">HA は長押しのたびに出せます（クールタイムなし）。そのため回復と妨害は選べません。</p>'); }
  let charId = null;
  function readChar() {
    return PS.cleanChar({
      id: charId || "u" + Date.now().toString(36), name: cf.name.value.trim() || "名前なし", role: cf.role.value, color: cf.color.value, image: images.char,
      desc: cf.desc.value.trim(), profile: cf.profile.value.trim(),
      hp: cf.hp.value, atk: cf.atk.value, def: cf.def.value, spd: cf.spd.value, capture: cf.capture.value,
      attack: { type: cf.atype.value, power: cf.apower.value, range: cf.arange.value, interval: cf.ainterval.value },
      hs: readAbility(cf, "hs"), ha: readAbility(cf, "ha"), custom: true
    });
  }
  function previewChar() {
    syncAbility(cf, "hs"); syncAbility(cf, "ha");
    $("#cprev").innerHTML = PS.plateHtml(readChar());
  }
  function fillChar(c) {
    charId = c ? c.id : null;
    const d = c || { name: "", role: "アタッカー", color: "#e86a3c", image: "", desc: "", profile: "", hp: 1000, atk: 100, def: 60, spd: 150, capture: 1,
      attack: { type: "melee", power: 1, range: 75, interval: 0.6 },
      hs: { name: "", type: "dash", power: 2, range: 220, cooldown: 9 }, ha: { name: "", type: "spin", power: 1.2, range: 100 } };
    cf.name.value = d.name; cf.role.value = d.role; cf.color.value = d.color; images.char = d.image || ""; cf.imagefile.value = "";
    cf.desc.value = d.desc || ""; cf.profile.value = d.profile || "";
    cf.hp.value = d.hp; cf.atk.value = d.atk; cf.def.value = d.def; cf.spd.value = d.spd; cf.capture.value = String(d.capture || 1);
    cf.atype.value = d.role === "ガンナー" ? "shot" : "melee"; cf.apower.value = d.attack.power; cf.arange.value = d.attack.range; cf.ainterval.value = d.attack.interval;
    fillAbility(cf, "hs", d.hs); fillAbility(cf, "ha", PS.cleanHA(d.ha));
    $("#c-del").classList.toggle("hidden", !c);
    previewChar(); listChars();
  }
  function listChars() {
    const l = PS.customChars().map((c) => PS.cleanChar(Object.assign({}, c, { custom: true })));
    $("#clist").innerHTML = l.length ? l.map((c) => '<div class="mk-item' + (c.id === charId ? " on" : "") + '" data-id="' + esc(c.id) + '">' + PS.avatarHtml(c, 40) + "<span>" + esc(c.name) + "<small>" + esc(c.role) + "</small></span></div>").join("")
      : '<div class="empty">まだありません。</div>';
  }
  cf.addEventListener("input", previewChar);
  cf.addEventListener("change", previewChar);
  // 通常攻撃の種類はロールで決まる（ガンナーだけ遠距離）
  cf.role.addEventListener("change", () => { cf.atype.value = cf.role.value === "ガンナー" ? "shot" : "melee"; cf.atype.dispatchEvent(new Event("change")); });
  cf.atype.addEventListener("change", () => { // 種類を変えたら射程の目安に合わせる
    if (cf.atype.value === "shot" && num(cf.arange.value, 0) < 200) { cf.arange.value = 330; cf.apower.value = 0.5; cf.ainterval.value = 0.2; }
    if (cf.atype.value === "melee" && num(cf.arange.value, 0) > 150) { cf.arange.value = 75; cf.apower.value = 1; cf.ainterval.value = 0.6; }
    previewChar();
  });
  readImageInput(cf, "char", 160, 160, previewChar);
  cf.addEventListener("submit", (e) => e.preventDefault());
  $("#c-save").addEventListener("click", () => {
    if (!cf.name.value.trim()) { cf.name.focus(); alert("名前を入れてください"); return; }
    const c = readChar(), list = PS.customChars(), i = list.findIndex((x) => x.id === c.id);
    if (i >= 0) list[i] = c; else list.push(c);
    if (!saveList("customChars", list)) return;
    fillChar(c);
    share("【ポイントストライク：キャラを作りました】\n" +
      "名前：" + c.name + "（" + c.role + "）\n説明文：" + (c.desc || "なし") + "\n設定：" + (c.profile || "なし") + "\n" +
      "体力" + c.hp + " 攻撃力" + c.atk + " 防御力" + c.def + " 速さ" + c.spd + "\n" +
      "HS「" + c.hs.name + "」：" + c.hs.desc + "（" + c.hs.cooldown + "秒）\nHA「" + c.ha.name + "」：" + c.ha.desc + "（クールタイムなし）\n" +
      "▼データ\n" + JSON.stringify(noImg(c)));
  });
  $("#c-new").addEventListener("click", () => fillChar(null));
  $("#c-del").addEventListener("click", () => {
    if (!charId || !confirm("このキャラを消しますか？")) return;
    saveList("customChars", PS.customChars().filter((x) => x.id !== charId)); fillChar(null);
  });
  $("#clist").addEventListener("click", (e) => { const t = e.target.closest("[data-id]"); if (t) fillChar(PS.customChars().find((x) => x.id === t.dataset.id)); });

  // ======================= カード =======================
  const kf = $("#kf");
  let cardId = null, el = "fire", rr = "SR";
  $("#k-el").innerHTML = Object.keys(PS.ELEMENTS).map((k) => '<button type="button" data-el="' + k + '" style="--c:' + PS.ELEMENTS[k].color + '">' + PS.ELEMENTS[k].label + (k === "none" ? "（白）" : "") + "</button>").join("");
  $("#k-rr").innerHTML = PS.RARITIES.map((r) => '<button type="button" data-rr="' + r + '">' + r + "</button>").join("");
  $("#k-el").addEventListener("click", (e) => { const b = e.target.closest("[data-el]"); if (b) { el = b.dataset.el; previewCard(); } });
  $("#k-rr").addEventListener("click", (e) => { const b = e.target.closest("[data-rr]"); if (b) { rr = b.dataset.rr; previewCard(); } });
  abilityFields($("#kab-box"), "k", false);
  function readCard() {
    return PS.cleanCard({ id: cardId || "c" + Date.now().toString(36), name: kf.name.value.trim() || "名前なし", element: el, rarity: rr, image: images.card,
      desc: kf.desc.value.trim(), atk: kf.atk.value, def: kf.def.value, hp: kf.hp.value, ability: readAbility(kf, "k"), custom: true });
  }
  function cardInfoHtml(c) {
    return '<div class="kinfo"><b>' + esc(c.name) + "</b>（" + PS.ELEMENTS[c.element].label + "・" + c.rarity + "）<br>" +
      "攻撃力 " + c.atk + "　防御力 " + c.def + "　体力 " + c.hp + "<br>" +
      "能力：" + esc(c.ability.desc) + "（" + c.ability.cooldown + "秒）" + (c.desc ? '<br><span class="small">' + esc(c.desc) + "</span>" : "") + "</div>";
  }
  function previewCard() {
    syncAbility(kf, "k");
    document.querySelectorAll("#k-el button").forEach((b) => b.classList.toggle("on", b.dataset.el === el));
    document.querySelectorAll("#k-rr button").forEach((b) => b.classList.toggle("on", b.dataset.rr === rr));
    const c = readCard();
    $("#kprev").innerHTML = PS.cardFaceHtml(c, "big") + cardInfoHtml(c);
  }
  function fillCard(c) {
    cardId = c ? c.id : null;
    const d = c || { name: "", element: "fire", rarity: "SR", image: "", desc: "", atk: 20, def: 10, hp: 100, ability: { type: "melee", power: 2, range: 120, cooldown: 12 } };
    kf.name.value = d.name; el = PS.ELEMENTS[d.element] ? d.element : "none"; rr = PS.RARITIES.includes(d.rarity) ? d.rarity : "R";
    images.card = d.image || ""; kf.imagefile.value = ""; kf.desc.value = d.desc || "";
    kf.atk.value = d.atk; kf.def.value = d.def; kf.hp.value = d.hp; fillAbility(kf, "k", d.ability);
    $("#k-del").classList.toggle("hidden", !c);
    previewCard(); listCards();
  }
  function listCards() {
    const l = PS.customCards().map((c) => PS.cleanCard(c));
    $("#klist").innerHTML = l.length ? l.map((c) => PS.cardFaceHtml(c, c.id === cardId ? "on" : "")).join("") : '<div class="empty">まだありません。</div>';
  }
  kf.addEventListener("input", previewCard);
  kf.addEventListener("change", previewCard);
  readImageInput(kf, "card", 120, 160, previewCard);
  kf.addEventListener("submit", (e) => e.preventDefault());
  $("#k-save").addEventListener("click", () => {
    if (!kf.name.value.trim()) { kf.name.focus(); alert("名前を入れてください"); return; }
    const c = readCard(), list = PS.customCards(), i = list.findIndex((x) => x.id === c.id);
    if (i >= 0) list[i] = c; else list.push(c);
    if (!saveList("custom", list)) return;
    fillCard(c);
    share("【ポイントストライク：カードを作りました】\n" +
      "名前：" + c.name + "（属性：" + PS.ELEMENTS[c.element].label + "・" + c.rarity + "）\n説明文：" + (c.desc || "なし") + "\n" +
      "攻撃力" + c.atk + " 防御力" + c.def + " 体力" + c.hp + "\n能力：" + c.ability.desc + "（" + c.ability.cooldown + "秒）\n" +
      "▼データ\n" + JSON.stringify(noImg(c)));
  });
  $("#k-new").addEventListener("click", () => fillCard(null));
  $("#k-del").addEventListener("click", () => {
    if (!cardId || !confirm("このカードを消しますか？")) return;
    saveList("custom", PS.customCards().filter((x) => x.id !== cardId)); fillCard(null);
  });
  $("#klist").addEventListener("click", (e) => { const t = e.target.closest("[data-card]"); if (t) fillCard(PS.customCards().find((x) => x.id === t.dataset.card)); });

  fillChar(null);
  fillCard(null);
  if (location.hash === "#card") document.querySelector('[data-tab="card"]').click();
})();
