// ゲーム（index.html）と作成ページ（maker.html）で共通の部品
(function () {
  "use strict";
  const PS = (window.PS = {});
  PS.store = {
    get(k, d) { try { const v = localStorage.getItem("pstrike:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("pstrike:" + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  PS.esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  PS.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  PS.num = (v, d) => { const n = Number(v); return v !== "" && v != null && isFinite(n) ? n : d; };
  const n = (v, d, lo, hi) => PS.clamp(PS.num(v, d), lo, hi);
  const esc = PS.esc;

  // 能力の種類（カードとキャラの技で共通）。short はカードに出す1文字、cat は分類、cd は使い直せるまでの時間の目安（秒）。
  // 攻撃は5つに分ける：近（前方に一撃が重い・押し返す）／遠（離れた敵に弾）／周（自分の周り）／連（何回も当てる・その間は動けない）／破（ガードを消す）
  PS.TYPES = {
    melee: { label: "近距離攻撃（前方に強い一撃）", short: "近", cat: "atk", cd: 8, f: ["power", "range"] },
    shot: { label: "遠距離攻撃（弾を撃つ）", short: "遠", cat: "atk", cd: 10, f: ["power", "range", "count"] },
    spin: { label: "周囲攻撃（自分の周り）", short: "周", cat: "atk", cd: 12, f: ["power", "range"] },
    rapid: { label: "連打攻撃（何回も当てる）", short: "連", cat: "atk", cd: 14, f: ["power", "range", "count"] },
    break: { label: "ガード破り", short: "破", cat: "atk", cd: 12, f: ["power", "range"] },
    dash: { label: "突進攻撃", short: "突", cat: "atk", cd: 9, f: ["power", "range"] },
    heal: { label: "回復", short: "回", cat: "sup", cd: 20, f: ["power", "range", "target"] },
    guard: { label: "防御（ダメージ軽減）", short: "防", cat: "sup", cd: 18, f: ["power", "range", "duration", "target"] },
    buff: { label: "強化（攻撃力アップ）", short: "強", cat: "sup", cd: 18, f: ["power", "range", "duration", "target"] },
    speed: { label: "強化（移動速度アップ）", short: "速", cat: "sup", cd: 15, f: ["power", "range", "duration", "target"] },
    stun: { label: "妨害（動けなくする）", short: "妨", cat: "sup", cd: 16, f: ["power", "range", "duration"] },
    backstep: { label: "移動（後ろへ跳ぶ）", short: "跳", cat: "sup", cd: 7, f: ["range"] }
  };
  PS.CATS = { atk: "攻撃", sup: "補助" };
  PS.RAPID_GAP = 0.14; // 連打の1回ごとの間（秒）
  PS.BREAK_RATE = 2; // ガード中の敵へのガード破りの倍率
  PS.FIELD_HINT = {
    heal: "威力：最大体力に対する回復の割合（0.3 = 30%）",
    guard: "威力：ダメージを減らす割合（0.5 = 50%）",
    buff: "威力：攻撃力を上げる割合（0.3 = 30%）",
    speed: "威力：移動速度を上げる割合（0.5 = 50%）",
    stun: "威力：0ならダメージなし。範囲：自分からの半径",
    rapid: "威力：1回あたりの倍率。数：当てる回数（攻撃中は動けない）",
    break: "威力：攻撃力に掛ける倍率。ガード中の敵には2倍で、ガードを消す",
    backstep: "範囲：跳ぶ距離"
  };
  PS.DEFAULT_HINT = "威力：攻撃力に掛ける倍率（2 = 200%）。範囲：キャラの半径は22";
  const pct = (v) => Math.round(v * 100) + "%";
  PS.autoDesc = function (a) {
    const who = a.target === "ally" ? "自分と近くの味方" : "自分";
    switch (a.type) {
      case "melee": return "前方の敵に攻撃力の" + pct(a.power) + "のダメージを与え、押し返す";
      case "spin": return "周りの敵に攻撃力の" + pct(a.power) + "のダメージ";
      case "rapid": return "前方の敵に" + (a.count || 1) + "回、1回" + pct(a.power) + "のダメージ（攻撃中は動けない）";
      case "break": return "前方の敵に" + pct(a.power) + "のダメージ。ガードを消し、ガード中の敵には2倍";
      case "shot": return ((a.count || 1) > 1 ? a.count + "発の弾" : "弾") + "を撃ち、当たった敵に" + pct(a.power) + "のダメージ" + (a.pierce ? "（貫通）" : "");
      case "dash": return "前へ突進し、ぶつかった敵に" + pct(a.power) + "のダメージ";
      case "backstep": return "後ろへ跳んで距離を取る";
      case "heal": return who + "の体力を" + pct(a.power) + "回復";
      case "guard": return a.duration + "秒間、" + who + "の受けるダメージを" + pct(a.power) + "減らす";
      case "buff": return a.duration + "秒間、" + who + "の攻撃力を" + pct(a.power) + "上げる";
      case "speed": return a.duration + "秒間、" + who + "の移動速度を" + pct(a.power) + "上げる";
      case "stun": return "周りの敵を" + a.duration + "秒動けなくする" + (a.power > 0 ? "（" + pct(a.power) + "のダメージ）" : "");
    }
    return "";
  };

  PS.ELEMENTS = {
    fire: { label: "火", color: "#e8503a", dark: "#7a1d10" },
    water: { label: "水", color: "#3a8ee8", dark: "#123f75" },
    wood: { label: "木", color: "#3fb35a", dark: "#165a26" },
    none: { label: "無", color: "#e8e8e8", dark: "#6b6b6b" }
  };
  PS.RARITIES = ["R", "SR", "UR"];
  PS.ROLES = ["アタッカー", "タンク", "ガンナー", "スプリンター"];

  // ---------- データを整える（壊れた値でもゲームが止まらないように） ----------
  const str = (v, d, max) => String(v == null || v === "" ? d : v).slice(0, max || 200);
  const img = (v) => (typeof v === "string" && /^data:image\//.test(v) ? v : "");
  PS.cleanAbility = function (a) {
    a = a || {};
    const t = PS.TYPES[a.type] ? a.type : "melee";
    const o = { type: t, power: n(a.power, t === "heal" ? 0.2 : t === "rapid" ? 0.5 : 1, 0, 20), range: n(a.range, 100, 10, 1200), cooldown: n(a.cooldown, PS.TYPES[t].cd, 0.5, 120) };
    if (["guard", "buff", "speed", "stun"].includes(t)) o.duration = n(a.duration, 3, 0.5, 30);
    if (t === "shot") { o.count = Math.round(n(a.count, 1, 1, 15)); o.spread = n(a.spread, 40, 0, 180); o.speed = n(a.speed, 750, 200, 2000); o.pierce = !!a.pierce; }
    if (t === "rapid") { o.count = Math.round(n(a.count, 5, 2, 12)); o.range = Math.min(o.range, 220); }
    if (t === "break") o.range = Math.min(o.range, 220);
    if (["heal", "guard", "buff", "speed"].includes(t)) o.target = a.target === "ally" ? "ally" : "self";
    if (a.arc) o.arc = n(a.arc, 110, 20, 360);
    if (a.name != null) o.name = str(a.name, "スキル", 20);
    o.desc = str(a.desc, PS.autoDesc(o), 80);
    return o;
  };
  // HA（ヒーローアクション）はクールタイムなし。何度でも出せるので、回復と妨害（スタン）は選べない（後ろへ跳ぶにする）
  PS.HA_NG = ["heal", "stun"];
  PS.cleanHA = function (h) {
    h = Object.assign({}, h || {});
    if (PS.HA_NG.includes(h.type)) h = { type: "backstep", range: 160, name: h.name };
    const o = PS.cleanAbility(Object.assign({}, h, { cooldown: 0.5 }));
    o.cooldown = 0; o.name = str(h.name, "ヒーローアクション", 20);
    return o;
  };
  PS.cleanChar = function (c) {
    const at = c.attack || {};
    // 通常攻撃はロールで決まる：ガンナーだけ遠距離（範囲が広い）、ほかは近距離（範囲は110まで）
    const role = PS.ROLES.includes(c.role) ? c.role : "アタッカー";
    const shot = role === "ガンナー";
    return {
      id: str(c.id, "x" + Date.now().toString(36), 40), name: str(c.name, "名前なし", 16), role,
      color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : "#888888", image: img(c.image),
      profile: str(c.profile, "", 400), desc: str(c.desc, "", 200),
      hp: Math.round(n(c.hp, 1000, 1, 99999)), atk: Math.round(n(c.atk, 100, 1, 9999)), def: Math.round(n(c.def, 60, 0, 9999)),
      spd: Math.round(n(c.spd, 150, 60, 400)), capture: n(c.capture, role === "スプリンター" ? 2 : 1, 0.5, 3),
      attack: { type: shot ? "shot" : "melee", power: n(at.power, 1, 0.05, 10), range: shot ? n(at.range, 330, 250, 900) : n(at.range, 75, 30, 110), interval: n(at.interval, 0.6, 0.1, 3), arc: n(at.arc, 110, 20, 360), speed: n(at.speed, 800, 200, 2000) },
      hs: Object.assign(PS.cleanAbility(c.hs), { name: str(c.hs && c.hs.name, "ヒーロースキル", 20) }),
      ha: PS.cleanHA(c.ha),
      custom: !!c.custom
    };
  };
  PS.cleanCard = function (c) {
    const el = PS.ELEMENTS[c.element] ? c.element : "none";
    return {
      id: str(c.id, "c" + Date.now().toString(36), 40), name: str(c.name, "名前なし", 16),
      rarity: ["N", "R", "SR", "UR"].includes(c.rarity) ? c.rarity : "R", element: el,
      color: PS.ELEMENTS[el].color, image: img(c.image), desc: str(c.desc, "", 120),
      atk: Math.round(n(c.atk, 0, -9999, 9999)), def: Math.round(n(c.def, 0, -9999, 9999)), hp: Math.round(n(c.hp, 0, -99999, 99999)),
      ability: PS.cleanAbility(c.ability), custom: !!c.custom
    };
  };
  PS.customChars = () => PS.store.get("customChars", []);
  PS.customCards = () => PS.store.get("custom", []);
  PS.loadChars = () => (window.PS_CHARACTERS || []).map((c) => PS.cleanChar(Object.assign({}, c, { desc: c.desc, profile: c.profile })))
    .concat(PS.customChars().map((c) => PS.cleanChar(Object.assign({}, c, { custom: true }))));
  PS.loadCards = () => (window.PS_CARDS || []).filter((c) => c && c.id).map(PS.cleanCard)
    .concat(PS.customCards().filter((c) => c && c.id).map((c) => PS.cleanCard(Object.assign({}, c, { custom: true }))));

  // ---------- 見た目 ----------
  PS.avatarHtml = function (c, size) {
    const s = size || 54;
    const st = "width:" + s + "px;height:" + s + "px;font-size:" + Math.round(s * 0.42) + "px;";
    return c.image ? '<div class="ava" style="' + st + "background-image:url(" + c.image + ");border-color:" + c.color + '"></div>'
      : '<div class="ava" style="' + st + "background:" + c.color + '">' + esc(c.name[0] || "?") + "</div>";
  };
  const atkText = (c) => (c.attack.type === "shot" ? "遠距離" : "近距離") + "・威力" + pct(c.attack.power) + "・射程" + Math.round(c.attack.range) + "・" + c.attack.interval + "秒ごと";
  PS.plateHtml = function (c) {
    const g = (label, v, max) => '<div class="stat-row"><span>' + label + '</span><span class="gauge"><i style="width:' + PS.clamp(v / max * 100, 4, 100) + '%"></i></span><span>' + v + "</span></div>";
    return '<div class="plate"><div class="plate-head">' + PS.avatarHtml(c, 64) + "<div><h3>" + esc(c.name) + '</h3><span class="role">' + esc(c.role) + "</span>" +
      (c.custom ? ' <span class="tag">オリジナル</span>' : "") + "</div></div>" +
      (c.desc ? '<p class="pdesc">' + esc(c.desc) + "</p>" : "") +
      g("体力", c.hp, 1800) + g("攻撃力", c.atk, 130) + g("防御力", c.def, 140) + g("速さ", c.spd, 220) +
      '<div class="skill">通常攻撃：' + atkText(c) + (c.capture !== 1 ? "<br>拠点を取る速さ×" + c.capture : "") + "</div>" +
      '<div class="skill"><b>HS ' + esc(c.hs.name) + "</b>（ゲージ" + c.hs.cooldown + "秒・エリアでは2倍の速さ）<br>" + esc(c.hs.desc) + "</div>" +
      '<div class="skill"><b>HA ' + esc(c.ha.name) + "</b>（長押し・クールタイムなし）<br>" + esc(c.ha.desc) + "</div>" +
      (c.profile ? '<div class="skill prof"><b>設定</b><br>' + esc(c.profile).replace(/\n/g, "<br>") + "</div>" : "") + "</div>";
  };
  // カードの絵（デッキ・作成・バトルで共通）
  PS.cardFaceHtml = function (c, cls) {
    const el = PS.ELEMENTS[c.element] || PS.ELEMENTS.none;
    const art = c.image ? "background-image:url(" + c.image + ")" : "background:radial-gradient(circle at 50% 35%," + el.color + "," + el.dark + ")";
    return '<div class="cface rr-' + esc(c.rarity) + " " + (cls || "") + '" style="--el:' + el.color + ";--eld:" + el.dark + '" data-card="' + esc(c.id) + '">' +
      '<div class="cart" style="' + art + '">' + (c.image ? "" : '<span class="cbig">' + esc(c.name[0] || "?") + "</span>") + "</div>" +
      '<span class="crr r-' + esc(c.rarity) + '">' + esc(c.rarity) + "</span>" +
      '<span class="cel">' + el.label + "</span>" +
      '<span class="ctype">' + esc((PS.TYPES[c.ability.type] || {}).short || "") + "</span>" +
      '<span class="cname">' + esc(c.name) + '</span><i class="cshine"></i></div>';
  };

  // 画像を小さくして保存用の文字列にする
  PS.readImage = function (file, w, h) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = rej;
      fr.onload = () => {
        const im = new Image();
        im.onerror = rej;
        im.onload = () => {
          const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
          const k = Math.max(w / im.width, h / im.height), dw = im.width * k, dh = im.height * k;
          cv.getContext("2d").drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
          res(cv.toDataURL("image/jpeg", 0.85));
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  };
})();
