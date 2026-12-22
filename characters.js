// キャラのデータ（オリジナルキャラ5体）。
// hp / atk / def / spd は基本のステータス。デッキのカードの値がここに足される。
// attack：通常攻撃、hs：ヒーロースキル、ha：ヒーローアクション。
// 技の type は cards.js の能力と同じ（melee / shot / spin / rapid / break / dash / heal / guard / buff / speed / stun / backstep）。
// ロールごとの差：アタッカー＝攻撃力が高い／タンク＝体力・防御が高く遅い／ガンナー＝遠くから撃てるが打たれ弱い／スプリンター＝足が速く拠点を2倍で取る。
window.PS_CHARACTERS = [
  {
    id: "leona", name: "レオナ", role: "アタッカー", color: "#e8613c", capture: 1,
    desc: "大剣使いの剣士。近くの敵を一気になぎ払う。",
    hp: 1050, atk: 120, def: 60, spd: 150,
    attack: { type: "melee", power: 1.0, range: 78, arc: 110, interval: 0.55 },
    hs: { name: "烈風突き", desc: "前へ突進し、ぶつかった敵に攻撃力の220%のダメージ", type: "dash", power: 2.2, range: 250, cooldown: 8 },
    ha: { name: "旋風斬り", desc: "その場で回転し、周りの敵に130%のダメージ", type: "spin", power: 1.3, range: 100, cooldown: 4 }
  },
  {
    id: "gard", name: "ガルド", role: "タンク", color: "#6d8fa8", capture: 1,
    desc: "大盾の守護者。仲間を守り、前線を支える。",
    hp: 2000, atk: 65, def: 160, spd: 115,
    attack: { type: "melee", power: 1.0, range: 72, arc: 120, interval: 0.75 },
    hs: { name: "守護の陣", desc: "近くの味方の受けるダメージを5秒間50%減らす", type: "guard", target: "ally", power: 0.5, range: 220, duration: 5, cooldown: 14 },
    ha: { name: "シールドバッシュ", desc: "近くの敵に60%のダメージを与え、1.2秒動けなくする", type: "stun", power: 0.6, range: 95, duration: 1.2, cooldown: 6 }
  },
  {
    id: "mint", name: "ミント", role: "ガンナー", color: "#3fbf7f", capture: 1,
    desc: "二丁拳銃のガンナー。中距離から撃ちまくる。",
    hp: 760, atk: 52, def: 45, spd: 150,
    attack: { type: "shot", power: 0.45, range: 330, speed: 700, interval: 0.16 },
    hs: { name: "バーストスプレッド", desc: "7発の弾を扇形に撃ち、1発90%のダメージ", type: "shot", count: 7, spread: 50, power: 0.9, range: 300, speed: 750, cooldown: 9 },
    ha: { name: "クイックステップ", desc: "後ろへすばやく跳んで距離を取る", type: "backstep", range: 170, cooldown: 4 }
  },
  {
    id: "jin", name: "ジン", role: "スプリンター", color: "#a46ee0", capture: 2,
    desc: "双短剣の忍び。足が速く、拠点を2倍の速さで取る。",
    hp: 780, atk: 82, def: 45, spd: 220,
    attack: { type: "melee", power: 0.65, range: 62, arc: 90, interval: 0.28 },
    hs: { name: "疾風", desc: "4秒間、移動速度が60%上がる", type: "speed", target: "self", power: 0.6, duration: 4, cooldown: 11 },
    ha: { name: "影跳び", desc: "前へ跳び、ぶつかった敵に80%のダメージ", type: "dash", power: 0.8, range: 180, cooldown: 4 }
  },
  {
    id: "sena", name: "セナ", role: "ガンナー", color: "#4aa3e8", capture: 1,
    desc: "長弓の射手。遠くから強い矢を放つ。",
    hp: 680, atk: 100, def: 35, spd: 140,
    attack: { type: "shot", power: 1.25, range: 430, speed: 900, interval: 0.95 },
    hs: { name: "流星の矢", desc: "敵を貫く矢を放ち、当たった敵すべてに300%のダメージ", type: "shot", pierce: true, power: 3.0, range: 620, speed: 1100, cooldown: 10 },
    ha: { name: "癒しの風", desc: "自分と近くの味方の体力を15%回復", type: "heal", target: "ally", power: 0.15, range: 220, cooldown: 12 }
  }
];
