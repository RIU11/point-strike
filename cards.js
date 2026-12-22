// カードのデータ。ここに足すと、デッキ編成で選べるようになる。
// 作成ページ（maker.html）で作ったカードは、この端末のブラウザに保存される（ここには入らない）。
// 保存のときに出る「▼データ」の1行を下の [ ] の中に貼る（最後に , を付ける）と、どの端末でも使えるカードになる。
//
// ■ 項目
//   id      : ほかと重ならない英数字
//   name    : カードの名前
//   rarity  : R / SR / UR
//   element : 属性。fire（火）/ water（水）/ wood（木）/ none（無・白）
//   desc    : カードの説明文
//   atk / def / hp : デッキに入れると、キャラの攻撃力・防御力・体力に足される
//   ability : カードの能力（バトル中にボタンで使う）
//     type     : 能力の種類（下の一覧）
//     power    : 威力。攻撃は攻撃力に掛ける倍率（2.0 = 200%）
//                heal は最大体力に対する回復の割合（0.3 = 30%）
//                guard / buff / speed は上がる・減る割合（0.5 = 50%）
//     range    : 範囲・射程（キャラの大きさは半径22）
//     duration : 効果が続く秒数（guard / buff / speed / stun）
//     cooldown : 次に使えるまでの秒数
//     target   : heal / guard / buff / speed のとき "self"（自分だけ）か "ally"（自分と範囲内の味方）
//     count    : shot のときの弾の数（省略すると1）
//     desc     : 説明文
//
// ■ 能力の種類（type）
//   melee    : 前方の敵を攻撃        spin  : 自分の周りの敵を攻撃
//   shot     : 弾を撃つ              dash  : 前へ突進して、ぶつかった敵を攻撃
//   backstep : 後ろへ跳ぶ            heal  : 体力を回復
//   guard    : 受けるダメージを減らす buff  : 攻撃力を上げる
//   speed    : 移動速度を上げる       stun  : 周りの敵を動けなくする（power があればダメージも）
//
// ■ 書き方の例（先頭の // を外すと使える）
// {
//   id: "sample_slash", name: "サンプル斬り", rarity: "R", element: "fire", desc: "炎をまとった一撃",
//   atk: 30, def: 10, hp: 100,
//   ability: { type: "melee", power: 2.0, range: 120, cooldown: 12, desc: "前方の敵に攻撃力の200%のダメージ" }
// },
window.PS_CARDS = [

];
