/*
 * UIデザイン工数見積もり（UIデザイナー分）  ui-estimate-basic.js
 * 使い方（Confluence の HTML マクロ）:
 *   <div id="ui-basic"></div>
 *   <script src="/download/attachments/ページID/ui-estimate-basic.js"></script>
 * 1ページに複数置くときは id の代わりに data-ui-basic="キー名" を使う。
 * 保存先: Confluence では分類ごとに分けた複数の Content Property、それ以外では localStorage。
 *
 * データの形（v: 4）
 *   c 画面のカテゴリ [ID, 名前, P80の倍率, 1画面の人月, 1画面の日数]（人月と日数は、工程の日数の合計から求めた控え）
 *   s 画面          [タイトル, カテゴリID, 数, リリース(1 MU=マスターアップ / 0 0DAY / 2 UPDATE), 進捗%, 画像名(あるときだけ)]
 *   p 工程          [名前, 1, {カテゴリID: 1画面の日数}, 0DAYに回せる(100)か発売までに必須(0)か]
 *   b 基盤 [名前, 1, 日数, 進捗%]   r 素材 [名前, リリース, 個数, 1個の日数, 進捗%, 画像名(あるときだけ)]   m 管理 [名前, 1, 作業量に対する%, 進捗%(-1は自動)]
 *   k dpm 1人月の日数 / ppl 人数 / from 開始日 / to 終了日(MU) / zero 0DAYの期日 / upd UPDATEの期日 / cap メンバーの人月(0なら人数×期間) / ob 基盤, or 素材 のP80の倍率（P50の何倍か）
 */
(() => {
'use strict';
/* ---------- 初期値（名前と数値はすべて記入例。似たものはまとめ、日数は切りのよい数字にしてある） ---------- */
const FIRST_DATA = {
  c: [['c1', '大きい画面', 1.5], ['c2', '普通の画面', 1.4], ['c3', '小さい画面', 1.3], ['c4', 'シーケンス', 1.6]],
  // 画面: [名前, カテゴリID, 画面数]
  s: [
    ['ロビー', 'c1', 1], ['バトルHUD', 'c1', 1], ['編成・装備', 'c1', 1], ['ショップ', 'c1', 1],
    ['タイトル・ホーム', 'c2', 2], ['マッチング・リザルト', 'c2', 2], ['キャラクター・装備詳細', 'c2', 2], ['マップ・ミッション', 'c2', 2], ['フレンド・ランキング', 'c2', 3], ['イベント', 'c2', 1],
    ['設定', 'c3', 4], ['お知らせ・メール', 'c3', 2], ['システム系の画面', 'c3', 4], ['ダイアログ', 'c3', 4],
    ['オープニング・エンディング', 'c4', 2], ['チュートリアル', 'c4', 1], ['結果・報酬の演出', 'c4', 3]
  ],
  // 工程: [名前, カテゴリごとの1画面の日数, 0DAYに回せるか]
  p: [
    ['設計・デザイン', [14, 7, 3.5, 6]], ['データ作成', [6, 3, 1.5, 3]], ['アニメ・テクスチャ作成', [6, 3, 1, 9]],
    ['ブラッシュアップ', [3, 1.5, 0.5, 2]], ['最後の仕上げ', [3, 1.5, 0.5, 2], 1]
  ],
  // 基盤: [名前, 日数]
  b: [
    ['コンセプト・調査', 30], ['画面遷移・情報設計', 20], ['プロトタイピング', 15], ['色・文字・レイアウトのルール', 20], ['共通コンポーネント', 30],
    ['共通テンプレート', 10], ['共通モーション・サウンド', 25], ['3D・シェーダー', 20], ['制作ルール・ガイドライン', 15], ['制作・検証環境', 15]
  ],
  // 素材: [名前, 個数, 1個の日数]
  r: [
    ['UIアイコン', 130, 0.5], ['アイテムアイコン', 50, 1], ['サムネイル', 50, 0.5], ['説明図・チュートリアル画像', 20, 1.5], ['ロゴ・バッジ', 30, 1],
    ['装飾・パターン', 35, 1], ['背景・マップ', 16, 2], ['フォント', 2, 15], ['エフェクト・アニメーション', 25, 1]
  ],
  // 管理: [名前, 作業量に対する%]
  m: [['他職種との調整', 4], ['レビュー・監修', 7], ['外部への指示・監修', 5], ['進行管理', 4], ['育成・保守', 4]]
};
/* 前の初期値。前の版からの移し替えに使う */
const row = (cat, names) => names.map(n => [n, cat, 1, 1, 0]);
const OLD = {
  v: 4,
  // 画面のカテゴリ: [ID, 名前, P80の倍率]。1画面のP50は工程ごとの日数 p の合計、P80はその何倍か
  c: [['c1', '大きい画面', 1.5], ['c2', '普通の画面', 1.4], ['c3', '小さい画面', 1.3], ['c4', 'ダイアログ', 1.3], ['c5', 'シーケンス', 1.6]],
  // 画面: [タイトル, カテゴリID, 数, 必須(0なら、「ゼロデイ可」の工程の工数だけゼロデイパッチへ), 進捗%(発売までの分が終われば100)]
  s: [
    ...row('c1', ['ロビー', 'バトルHUD', '編成・装備', 'ショップ']),
    ...row('c2', ['タイトル', 'ホームメニュー', 'マッチング', 'リザルト', 'キャラクター選択', '装備詳細', 'マップ', 'ミッション', 'ランキング', 'プロフィール', 'フレンド', 'イベント']),
    ...row('c3', ['設定', '音量設定', '操作設定', '表示設定', 'お知らせ', 'メール', 'セーブデータ', '言語選択', '利用規約', 'クレジット']),
    ['確認ダイアログ', 'c4', 8, 1, 0], ['エラー表示', 'c4', 6, 1, 0], ['報酬表示', 'c4', 6, 1, 0],
    ...row('c5', ['オープニング', 'チュートリアル導入', '勝敗演出', 'レベルアップ演出', '報酬獲得演出', 'エンディング'])
  ],
  // 1 画面の工程: [項目, 1(未使用), {カテゴリID: 1画面の日数}, ゼロデイに回せる(100)か必須(0)か]
  p: [
    ['UX設計・仕様検討', 1, [2, 1, 0.5, 0.1, 1]],
    ['情報設計', 1, [1.5, 0.5, 0.25, 0.1, 0.25]],
    ['レイアウト設計', 1, [2, 1, 0.5, 0.1, 0.5]],
    ['アートデザイン', 1, [6, 3, 1.5, 0.25, 3]],
    ['ステートデザイン', 1, [2, 1, 0.5, 0.1, 0.5]],
    ['モーション・演出制作', 1, [3, 1.5, 0.5, 0.1, 6]],
    ['画面固有素材制作', 1, [3, 1.5, 0.5, 0, 3]],
    ['UI組み込み', 1, [3, 1.5, 0.75, 0.25, 2]],
    ['多言語対応', 1, [0.5, 0.25, 0.2, 0.1, 0.25]],
    ['アクセシビリティ対応', 1, [0.25, 0.15, 0.1, 0.05, 0.1]],
    ['実機調整', 1, [2.25, 1.25, 0.4, 0.15, 1.25]],
    ['ブラッシュアップ', 1, [3, 1.5, 0.5, 0.1, 2]],
    ['最後の仕上げ', 1, [3, 1.5, 0.5, 0.1, 2], 100]
  ].map(([n, must, days, late = 0]) => [n, must, Object.fromEntries(days.map((v, i) => ['c' + (i + 1), v])), late]),
  // 2 デザイン基盤制作: [項目, 1(未使用), 日数, 進捗%]。土台なので、ゼロデイには回さない
  b: [
    ['UI/UXコンセプト策定', 1, 10], ['UIアートディレクション策定', 1, 12], ['リファレンス調査', 1, 5],
    ['画面遷移・ナビゲーション設計', 1, 5], ['共通操作体系設計', 1, 4], ['情報階層・表示ルール設計', 1, 8], ['通知・割り込み設計', 1, 5],
    ['2D UI・3D UIの連携設計', 1, 6], ['共通モーション・フィードバック設計', 1, 10], ['サウンド連携設計', 1, 6],
    ['デザインスタディ・プロトタイピング', 1, 15], ['カラーシステム設計', 1, 6], ['タイポグラフィシステム設計', 1, 8],
    ['レイアウトシステム設計', 1, 8], ['共通コンポーネント制作', 1, 30], ['共通画面テンプレート制作', 1, 12],
    ['共通マテリアル・シェーダー制作', 1, 12], ['共通モーション制作', 1, 10], ['リソース制作ルール策定', 1, 5],
    ['素材生成・制作支援環境整備', 1, 10], ['デザインガイドライン作成', 1, 10], ['評価・検証環境整備', 1, 5]
  ],
  // 3 リソース制作: [項目, 必須, 個数, 1個の日数]
  r: [
    ['機能アイコン', 1, 60, 0.5], ['アイテムアイコン', 1, 50, 1], ['ステータスアイコン', 1, 30, 0.5],
    ['マップアイコン', 1, 20, 0.5], ['コントローラーアイコン', 1, 20, 0.3], ['キャラクターサムネイル', 1, 20, 0.5],
    ['装備サムネイル', 1, 50, 0.3], ['イラスト・説明図', 1, 10, 1.5], ['チュートリアル用画像・動画', 1, 10, 1.5],
    ['ロゴ・エンブレム', 1, 5, 3], ['バッジ・称号・メダル', 1, 30, 0.7], ['ステッカー・装飾グラフィック', 1, 20, 1],
    ['テクスチャ・パターン', 1, 15, 1], ['背景グラフィック', 1, 8, 2], ['マップグラフィック', 1, 5, 4],
    ['フォント・専用グリフ', 1, 2, 15], ['UIエフェクト素材', 1, 15, 1], ['汎用アニメーション素材', 1, 10, 1]
  ],
  // 4 制作管理・ディレクション: [項目, 必須, 1〜3の合計に対する%]
  m: [
    ['仕様検討・他職種との調整', 1, 4], ['デザインレビュー', 1, 4], ['アートディレクション', 1, 3],
    ['外部協業先への制作指示', 1, 1], ['外部制作物の監修・修正', 1, 2], ['制作指示書・仕様書作成', 1, 2],
    ['制作計画・工数見積もり', 1, 1], ['タスク管理・進捗管理', 1, 3], ['メンバーへの技術支援・育成', 1, 2],
    ['デザイン基盤・共通素材の保守管理', 1, 2]
  ],
  // dpm: 1人月の日数、ppl: デザイナーの人数、mon: 使える期間、oth: 基盤・素材のP80の倍率
  // el: 開始からの月数、use: 実際に使った人月（0なら 人数×月数）
  k: { dpm: 20, ppl: 10, mon: 9, oth: 1.3, el: 0, use: 0 }
};
// 2〜4の項目にも進捗を持たせる。4 管理の -1 は「自動」（1〜3の進み具合に合わせる）
OLD.b.forEach(r => r.push(0)); OLD.r.forEach(r => r.push(0)); OLD.m.forEach(r => r.push(-1));

const STAGE = [[0, '未着手'], [15, '設計'], [40, 'デザイン'], [70, '組込'], [85, '調整'], [100, '完了']];
const STEP = [[0, '未着手'], [25, '25%'], [50, '50%'], [75, '75%'], [100, '完了']], AUTO = [[-1, '自動'], ...STEP];
/* 進捗の色。0 未着手 / 1 設計 / 2 デザイン / 3 組込 / 4 調整 / 5 完了 / a 自動 */
const tone = v => v < 0 ? 'a' : v <= 0 ? 0 : v < 40 ? 1 : v < 70 ? 2 : v < 85 ? 3 : v < 100 ? 4 : 5;
const AT = { s: 4, b: 3, r: 4, m: 3 };   // 進捗を入れている列
const CAT = [['p', '画面'], ['b', '基盤'], ['r', '素材'], ['m', '管理']];
/* 名前にマウスを重ねたときの補足 */
const HINT = {
  b: { 'UIアートディレクション策定': '最初の方針づくり。日々の監修は「管理」へ', '画面遷移・ナビゲーション設計': 'プランナー主導。デザイナーが加わる分だけ', '共通操作体系設計': 'プランナー主導。デザイナーが加わる分だけ', '共通モーション・フィードバック設計': 'ルール決めまで。動きは「共通モーション制作」へ', 'タイポグラフィシステム設計': 'フォント自体の制作は「素材」へ', '共通モーション制作': '動きの素材単体は「素材」へ' },
  m: { '仕様検討・他職種との調整': '画面ごとの仕様検討は「画面」へ', 'アートディレクション': '制作中の監修。方針づくりは「基盤」へ', 'デザイン基盤・共通素材の保守管理': '作った後の維持。新規は「基盤」へ' },
};

/* ---------- 計算（単位は日） ---------- */
const clone = o => JSON.parse(JSON.stringify(o));
const num = (v, d = 0, max = 1e6) => {
  if (v === '' || v === null || v === undefined) return d;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : d;
};
const add = a => a.reduce((x, y) => x + y, 0);
const both = v => add(v);
/*
 * P50とP80の合算。
 * P80どうしを足すと「全部が同時に悪いほうへ転ぶ」計算になるため、乱数で4000回試して合計のP50とP80を読む。
 * 1画面のずれは対数正規分布とし、半分はチーム全体に共通するずれ、半分は画面ごとのずれとみなす。
 */
const Z80 = 0.8416, SHARED = 0.5, TRIES = 4000;
const DRAW = (() => {   // 入力が同じなら結果も同じになるよう、乱数は固定の種から作る
  let a = 20261230;
  const u = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const z = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()), row = [];
  return { team: Float64Array.from({ length: TRIES }, z), own: i => row[i] ??= Float64Array.from({ length: TRIES }, z) };
})();
/* parts: [P50の合計日数, 画面数, P80の倍率, 乱数の番号]。画面数 0 は「全体で1つのかたまり」 */
function sample(parts) {
  const all = new Float64Array(TRIES);
  for (const [days, n, ratio, no] of parts) {
    if (!(days > 0)) continue;
    const s = Math.log(Math.max(1, ratio)) / Z80, team = n ? s * Math.sqrt(SHARED) : s, v = n ? s * s * (1 - SHARED) : 0;
    const mean = Math.exp(v / 2), dev = n ? Math.sqrt((Math.exp(v) - 1) * Math.exp(v) / n) : 0, own = DRAW.own(no);
    for (let i = 0; i < TRIES; i++) all[i] += days * Math.exp(team * DRAW.team[i]) * Math.max(0.2, mean + dev * own[i]);
  }
  return all.sort();
}
const spread = parts => { const all = sample(parts); return [all[TRIES * 0.5], all[TRIES * 0.8]]; };
/* ---------- 日付 ---------- */
/* 'YYYY-MM-DD' を日付にする。正しくなければ null */
function day(v) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || ''), t = m && new Date(+m[1], m[2] - 1, +m[3]);
  return t && t.getMonth() === m[2] - 1 && t.getFullYear() === +m[1] ? t : null;
}
const iso = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
const DAY = 864e5, gapDays = (a, b) => Math.round((b - a) / DAY);
/* n か月後（端数は、その月の日数で割り当てる）。月末は、その月の末日に合わせる */
function later(t, n) {
  const w = Math.floor(n), at = k => { const y = t.getFullYear(), m = t.getMonth() + k; return new Date(y, m, Math.min(t.getDate(), new Date(y, m + 1, 0).getDate())); };
  const a = at(w), f = Math.round((n - w) * gapDays(a, at(w + 1)));
  return new Date(a.getFullYear(), a.getMonth(), a.getDate() + f);
}
/* a から b までの月数。b の日は含まない */
function months(a, b) {
  if (!a || !b || b <= a) return 0;
  let n = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  if (later(a, n) > b) n--;
  const p = later(a, n);
  return n + gapDays(p, b) / gapDays(p, later(a, n + 1));
}

/* 1項目を [MU, 0DAY, UPDATE] の3つに分けた日数で返す。どこに入れるかは TAG の番号 */
const TAG = { 1: 'MU', 0: '0DAY', 2: 'UPDATE' }, SLOT = { 1: 0, 0: 1, 2: 2 };
const when = v => v === 2 ? 2 : v ? 1 : 0;
function calcAll(d) {
  const k = d.k, sum = a => a.reduce((x, y) => x.map((v, i) => v + y[i]), [0, 0, 0]), put = (v, tag) => [0, 1, 2].map(i => i === SLOT[tag] ? v : 0);
  const part = (id, f) => add(d.p.map(r => f(r) ? r[2][id] || 0 : 0)), per = Object.fromEntries(d.c.map(([id]) => [id, part(id, () => 1)]));
  // 0DAY の画面でも、発売日に回るのは「0DAY可」の工程の分だけ。UPDATE の画面は丸ごと発売後
  const late = Object.fromEntries(d.c.map(([id]) => { const all = part(id, () => 1); return [id, all > 0 ? part(id, r => r[3]) / all : 0]; }));
  const screen = d.s.map(q => { const v = (per[q[1]] ?? 0) * q[2], z = v * (late[q[1]] || 0); return q[3] === 0 ? [v - z, z, 0] : put(v, q[3]); });
  const item = { p: screen, b: d.b.map(r => put(r[2], 1)), r: d.r.map(r => put(r[2] * r[3], r[1])) };
  const work = sum([...item.p, ...item.b, ...item.r]);
  item.m = d.m.map(r => work.map(w => w * r[2] / 100));
  const cat = {}; for (const [c] of CAT) cat[c] = sum(item[c]);
  // 残り: どの項目も 人月 × (1 - 進捗)。管理の「自動」は残った作業量に比例させる
  const rem = (c, v) => v.map((q, n) => q.map(x => x * (1 - d[c][n][AT[c]] / 100)));
  const left = { p: rem('s', screen), b: rem('b', item.b), r: rem('r', item.r) }, leftWork = sum([...left.p, ...left.b, ...left.r]);
  left.m = d.m.map((r, n) => r[3] < 0 ? leftWork.map(w => w * r[2] / 100) : item.m[n].map(x => x * (1 - r[3] / 100)));
  const leftCat = Object.fromEntries(CAT.map(([c]) => [c, sum(left[c])]));
  // 合計のP50とP80（人月）。管理は作業量に比例して増える
  const group = f => d.c.map((c, j) => [...d.s.reduce((a, q, n) => q[1] === c[0] && f(n) > 0 ? [a[0] + f(n), a[1] + q[2]] : a, [0, 0]), c[2], j]).map(g => [g[0], Math.max(1, g[1]), g[2], g[3]]);
  const pq = (parts, rate) => spread(parts).map(v => (v || 0) * (1 + rate) / k.dpm), rate = add(d.m.map(r => r[2])) / 100;
  // f は [MU, 0DAY, UPDATE] から数える量を選ぶ
  const FIRST = q => q[0], DAY0 = q => q[0] + q[1];
  const fullOf = f => pq([...group(n => f(screen[n])), [f(cat.b), 0, k.ob, 0], [f(cat.r), 0, k.or, 0]], rate), must = fullOf(FIRST), incl = fullOf(DAY0);
  const auto = add(d.m.map(r => r[3] < 0 ? r[2] : 0)) / 100;
  const partsOf = f => [...group(n => f(left.p[n])), [add(left.b.map(f)), 0, k.ob, 0], [add(left.r.map(f)), 0, k.or, 0]], fixed = f => add(left.m.filter((_, n) => d.m[n][3] >= 0).map(f)) / k.dpm;
  const restOf = f => pq(partsOf(f), auto).map(v => v + fixed(f));
  const rest = restOf(FIRST), restIncl = restOf(DAY0), restAll = restOf(both);
  // メンバーの人月: 開始日から終了日まで。始まっていれば、今日から終了日までの分に減らす
  const from = day(k.from), to = day(k.to), end = to && new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1), now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const len = from && end ? months(from, end) : 0, start = from && today > from ? today : from, cap = k.cap > 0 ? k.cap : k.ppl * len;
  const speed = len > 0 && cap > 0 ? cap / len : k.ppl, avail = len > 0 ? Math.min(cap, months(start, end) * speed) : cap;
  // 期間内に終わる見込み: 4000回の試算のうち、発売までの残りがメンバーの人月に収まった割合
  const chanceOf = (f, have, need) => {
    if (need[1] <= 1e-9) return 100;
    if (have <= 0) return 0;
    const room = (have - fixed(f)) * k.dpm / (1 + auto);
    return Math.max(1, Math.min(99, Math.round(sample(partsOf(f)).filter(v => v <= room + 1e-9).length / TRIES * 100)));
  };
  const chance = chanceOf(FIRST, avail, rest);
  // 期日ごと: その日までに終える分の合計（MU から順に足していく）と、その日までに使える人月。人数は MU の後も同じとみなす
  let before = null;
  const due = [[1, to, FIRST, rest], [0, day(k.zero), DAY0, restIncl], [2, day(k.upd), both, restAll]].map(([t, date, f, need]) => {
    if (!date || !len) return { t, date: null, need };
    const have = t === 1 ? avail : months(start, new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)) * speed, wrong = before && date < before;
    before = date;
    return { t, date, need, have, wrong, odds: chanceOf(f, have, need) };
  });
  const total = add(CAT.map(([c]) => both(cat[c]))), done = total > 0 ? 1 - add(CAT.map(([c]) => both(leftCat[c]))) / total : 0;
  return { per, late, screen, item, cat, left, leftCat, must, incl, rest, restIncl, restAll, done, len, start, cap, rate: speed, avail, chance, due };
}

/* ---------- データの形 ---------- */
const PARTS = ['c', 's', 'b', 'p', 'r', 'm', 'k'];   // 保存の単位。書く順でもある
const PART_NAME = { c: '画面のカテゴリ', s: '画面の一覧', p: '工程の日数', b: '基盤', r: '素材', m: '管理', k: '人数と期間' };
const round = (v, n) => +(+v).toFixed(n);
/* 画像の名前。行の5番目に入る。決まった形でなければ、画像なしとして扱う */
const IMG = /^t-[a-z0-9-]+\.(webp|png|jpg)$/, img = v => typeof v === 'string' && IMG.test(v) ? [v] : [];
const images = d => [...d.s, ...d.r].flatMap(q => img(q[5]));
const list = a => (Array.isArray(a) ? a : []).filter(Array.isArray);
function normalize(x) {
  if (!x || typeof x !== 'object') throw new Error('見積もりのデータではありません');
  // 前の版は、カテゴリと工程の組み合わせごとに日数を持っていた
  if (x.v === 3 || x.x?.length || list(x.c).some(r => r.length < 4) || list(x.p).some(r => typeof r[2] === 'object' && (r.length < 4 || r[3] % 100))) return modern(legacy(x), x);
  if (x.v !== 4 || !Array.isArray(x.c)) throw new Error('見積もりのデータではありません');
  const s = v => String(v ?? ''), on = v => v ? 1 : 0, o = { v: 4 };
  o.c = list(x.c).filter(r => /^c\d+$/.test(r[0])).map(r => [r[0], s(r[1]), Math.max(1, num(r[2], 1.4)), num(r[3]), r[4] === undefined ? null : num(r[4])]);
  if (!o.c.length) o.c = clone(SAMPLE.c);
  const ids = o.c.map(r => r[0]);
  o.s = list(x.s).map(r => [s(r[0]), ids.includes(r[1]) ? r[1] : ids[0], num(r[2], 1), when(r[3]), num(r[4], 0, 100), ...img(r[5])]);
  // 工程の値は、比率(%)で持っていた版もある。その場合は下の fit が日数に直す
  o.p = list(x.p).map(r => [s(r[0]), 1, Object.fromEntries(ids.map(id => [id, num(typeof r[2] === 'object' ? r[2]?.[id] : r[2])])), r[3] ? 100 : 0]);
  o.b = list(x.b).map(r => [s(r[0]), 1, num(r[2]), num(r[3], 0, 100)]);
  o.r = list(x.r).map(r => [s(r[0]), when(r[1]), num(r[2]), num(r[3]), num(r[4], 0, 100), ...img(r[5])]);
  o.m = list(x.m).map(r => [s(r[0]), 1, num(r[2]), r[3] === null || r[3] === undefined || r[3] < 0 ? -1 : num(r[3], 0, 100)]);
  o.k = period(x.k || {});
  return total(fit(o));
}
/* 工程の値の合計を、控えてある1画面の日数に合わせる。日数で保存してあれば変わらず、比率で保存してあれば日数になる */
function fit(o) {
  for (const c of o.c) {
    const id = c[0], want = c[4] ?? c[3] * o.k.dpm, sum = add(o.p.map(q => q[2][id]));
    if (sum > 0 ? Math.abs(sum - want) > 0.05 : want > 0 && o.p.length) o.p.forEach((q, n) => { q[2][id] = sum > 0 ? round(q[2][id] / sum * want, 2) : n ? 0 : round(want, 2); });
  }
  return o;
}
/* 工程の日数の合計から、1画面の日数と人月を出しておく */
function total(o) {
  for (const c of o.c) { const t = add(o.p.map(q => q[2][c[0]] || 0)); c[3] = round(t / o.k.dpm, 4); c[4] = round(t, 2); }
  return o;
}
/* 人数と期間。前の版は、基盤と素材のP80の倍率を1つ(oth)で持っていた。さらに前は「使える月数」と「開始からの月数」で持っていたので、日付に直す */
function period(k) {
  const o = { dpm: num(k.dpm, OLD.k.dpm) || OLD.k.dpm, ppl: num(k.ppl, OLD.k.ppl), ob: Math.max(1, num(k.ob ?? k.oth, OLD.k.oth)), or: Math.max(1, num(k.or ?? k.oth, OLD.k.oth)), cap: num(k.cap) };
  if ('from' in k || 'to' in k) return { ...o, from: day(k.from) ? k.from : '', to: day(k.to) ? k.to : '', zero: day(k.zero) ? k.zero : '', upd: day(k.upd) ? k.upd : '' };
  const t = new Date(), el = num(k.el), a = new Date(t.getFullYear(), t.getMonth() + (el > 0 ? -Math.round(el) : 1), 1), b = later(a, num(k.mon, OLD.k.mon));
  return { ...o, from: iso(a), to: num(k.mon, OLD.k.mon) > 0 ? iso(new Date(b.getFullYear(), b.getMonth(), b.getDate() - 1)) : '', zero: '', upd: '' };
}
/* 前の版から移したデータを、今の形に整える */
function modern(o, raw = {}) {
  const kept = list(raw.c), k = period(raw.k || o.k);
  return total(fit({ v: 4,
    c: o.c.map((c, j) => [c[0], c[1], c[2], 0, kept[j]?.length > 3 && kept[j][0] === c[0] ? kept[j][4] ?? num(kept[j][3]) * k.dpm : add(o.p.map(r => r[2][c[0]] || 0))]),
    s: o.s,
    p: o.p.map(r => [r[0], 1, Object.fromEntries(o.c.map(([id]) => [id, r[2][id] || 0])), r[3] ? 100 : 0]),
    b: o.b, r: o.r, m: o.m, k }));
}

/* ---------- 前の版からの移し替え（ここだけが OLD を使う） ---------- */
function legacy(x) {
  if (x && x.v === 3) x = fromV3(x);
  if (x && x.v === 4 && x.x?.length) x = foldX(splitOldX(x));
  if (!x || typeof x !== 'object' || x.v !== 4 || !Array.isArray(x.c)) throw new Error('見積もりのデータではありません');
  const list = a => (Array.isArray(a) ? a : []).filter(Array.isArray), s = v => String(v ?? ''), on = v => v ? 1 : 0, o = { v: 4 };
  o.c = list(x.c).filter(r => /^c\d+$/.test(r[0])).map(r => [r[0], s(r[1]), Math.max(1, num(r[2], OLD.c.find(q => q[0] === r[0] && q[1] === r[1])?.[2] ?? 1.4))]);
  if (!o.c.length) o.c = clone(OLD.c);
  const ids = o.c.map(r => r[0]);
  // 消えたカテゴリを指す画面は、先頭のカテゴリに付け替える
  o.s = list(x.s).map(r => [s(r[0]), ids.includes(r[1]) ? r[1] : ids[0], num(r[2], 1), when(r[3]), num(r[4], 0, 100)]);
  o.p = list(x.p).flatMap(r => {
    const days = f => Object.fromEntries(ids.map(id => [id, f === 1 ? num(r[2]?.[id]) : +(num(r[2]?.[id]) * f).toFixed(4)])), name = s(r[0]);
    // 前の版は工程ごとに割合(%)を持っていた。一部だけ回せる工程は、合計を変えずに「必須」と「ゼロデイ可」の2つに分ける
    let late = r.length > 3 ? num(r[3], 0, 100) : r[1] ? name === 'ブラッシュアップ' ? 50 : 0 : 100;
    if (name === 'モーション・演出制作' && late === 30) late = 0;
    if (late === 0 || late === 100) return [[name, 1, days(1), late]];
    return [[name, 1, days(1 - late / 100), 0], [name === 'ブラッシュアップ' ? '最後の仕上げ' : name + '（後から足せる分）', 1, days(late / 100), 100]];
  });
  // 初期値との比較に使うので、並び順は SAMPLE とそろえる
  // 前の版は、基盤と素材の進捗を k.pb と k.pr に1つずつ持っていた
  const go = (v, old) => num(v ?? old, 0, 100);
  o.b = list(x.b).map(r => [s(r[0]), 1, num(r[2]), go(r[3], x.k?.pb)]);
  o.r = list(x.r).map(r => [s(r[0]), on(r[1]), num(r[2]), num(r[3]), go(r[4], x.k?.pr)]);
  o.m = list(x.m).map(r => [s(r[0]), 1, num(r[2]), r[3] === undefined || r[3] === null || r[3] < 0 ? -1 : go(r[3])]);
  o.k = {}; for (const n in OLD.k) o.k[n] = num(x.k?.[n], OLD.k[n]);
  if (!o.k.dpm) o.k.dpm = OLD.k.dpm;
  return o;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/* 以前あった「2 全体対応・仕上げ」の初期値。[項目, 必須, 種別(s 画面数連動 / r 周回), 周回数, 日数] */
const OLD_X = [
  ['多言語対応', 1, 's', 0, 0.2], ['アクセシビリティ対応', 1, 's', 0, 0.1], ['解像度・プレイ環境別の調整', 1, 's', 0, 0.25],
  ['画面間のデザイン整合性調整', 1, 'r', 2, 5], ['通しプレイによる体験検証・改善', 1, 'r', 3, 4], ['全体ポリッシュ', 1, 'r', 2, 10]
];
/*
 * 「2 全体対応・仕上げ」を「1 画面」の工程へ移す。
 * すべて初期値のままなら新しい初期値に置き換える。直してあれば、合計の日数が変わらないように各画面へ割り振る。
 */
function foldX(x) {
  const ids = x.c.map(r => r[0]), p = clone(x.p || []), b = clone(x.b || []);
  const get = n => p.find(r => r[0] === n), days = r => ids.map(id => num(r?.[2]?.[id]));
  const oldFix = [1.5, 0.75, 0.25, 0.1, 1], oldPol = [4, 2, 0.75, 0.1, 3];
  if (same(x.x.map(r => [r[0], ...r.slice(2)]), OLD_X.map(r => [r[0], ...r.slice(2)])) && x.x.every(r => r[1]) && same(ids, OLD.c.map(r => r[0]))
    && same(days(get('実機調整')), oldFix) && same(days(get('ブラッシュアップ')), oldPol)) {
    const now = n => n === 'ブラッシュアップ' ? [n, 1, { c1: 6, c2: 3, c3: 1, c4: 0.2, c5: 4 }] : clone(OLD.p.find(r => r[0] === n)), at = p.indexOf(get('実機調整'));
    for (const n of ['実機調整', 'ブラッシュアップ']) get(n)[2] = now(n)[2];
    p.splice(at, 0, now('多言語対応'), now('アクセシビリティ対応'));
    return { ...x, p, b, x: [] };
  }
  const count = id => add((x.s || []).map(r => r[1] === id ? num(r[2]) : 0));
  const into = { '解像度・プレイ環境別の調整': '実機調整', '画面間のデザイン整合性調整': 'ブラッシュアップ', '全体ポリッシュ': 'ブラッシュアップ' };
  for (const [name, must, kind, n, d] of x.x) {
    if (name === '通しプレイによる体験検証・改善' && n === 3 && d === 4) continue;   // P80との差で見込む
    // 必須の設定が同じ工程があればそこへ足し、なければ独立した工程にする
    let to = get(into[name] || name);
    if (to && !to[1] !== !must) to = null;
    // 周回で見積もった日数は、その工程（なければ全工程）の日数が多いカテゴリほど多く配る
    const base = to && add(days(to)) ? days(to) : ids.map(id => add(p.map(r => num(r[2]?.[id]))));
    const all = add(ids.map((id, i) => base[i] * count(id)));
    if (kind === 'r' && !all) { b.push([name, must, num(n) * num(d)]); continue; }
    if (!to) p.push(to = [name, must, Object.fromEntries(ids.map(id => [id, 0]))]);
    ids.forEach((id, i) => { to[2][id] = +(num(to[2][id]) + (kind === 's' ? num(d) : num(n) * num(d) * base[i] / all)).toFixed(4); });
  }
  return { ...x, p, b, x: [] };
}
/*
 * さらに前の「2 横断設計・調整」に [項目, 必須, 日数] で入っていた内容を、新しい分類へ移す。
 * 日数を直していない項目は新しい初期値に、直した項目はその日数を保つ。
 */
function splitOldX(x) {
  const old = (Array.isArray(x.x) ? x.x : []).filter(r => Array.isArray(r) && r.length === 3);
  if (!old.length) return x;
  const was = { '画面遷移・ナビゲーション設計': 8, '共通操作体系設計': 6, '情報階層・表示ルール設計': 8, 'チュートリアル・学習導線設計': 10, '通知・割り込み設計': 5, '2D UI・3D UIの連携設計': 6,
    '共通モーション・フィードバック設計': 10, 'サウンド連携設計': 6, '多言語対応': 8, 'アクセシビリティ対応': 6, '解像度・プレイ環境別の調整': 10, '画面間のデザイン整合性調整': 10, '通しプレイによる体験検証・改善': 12, '全体ポリッシュ': 20 };
  const screens = add((x.s || []).map(r => num(r[2]))), base = [], own = [];
  for (const [name, must, days] of old) {
    const keep = was[name] === days, b = OLD.b.find(r => r[0] === name), n = OLD_X.find(r => r[0] === name);
    // 学習導線は「1 画面」のチュートリアルの画面で数えるため、手を入れていなければ外す
    if (name === 'チュートリアル・学習導線設計' && keep) continue;
    if (b || name === 'チュートリアル・学習導線設計') base.push([name, must, keep ? b[2] : days]);
    else if (n && keep) own.push([name, must, ...n.slice(2)]);
    else if (n && n[2] === 's' && screens) own.push([name, must, 's', 0, +(num(days) / screens).toFixed(3)]);
    else own.push([name, must, 'r', 1, days]);
  }
  const b = x.b || [], fresh = base.filter(r => !b.some(q => q[0] === r[0])), at = b.findIndex(r => r[0] === 'リファレンス調査') + 1;
  return { ...x, x: [...x.x.filter(r => r.length !== 3), ...own], b: [...b.slice(0, at), ...fresh, ...b.slice(at)] };
}
/* 前の版（種類ごとの数だけを持つ形）から変換する。「対象外」だった項目はゼロデイ扱いになる */
function fromV3(x) {
  const t = (Array.isArray(x.t) ? x.t : []).filter(Array.isArray), id = j => 'c' + (j + 1);
  const asIs = JSON.stringify(t.map(r => [r[0], r[1]])) === JSON.stringify([['大きい画面', 4], ['普通の画面', 12], ['小さい画面', 10], ['ダイアログ', 20], ['シーケンス', 6]]);
  return { ...x, v: 4, c: t.map((r, j) => [id(j), r[0]]), s: asIs ? clone(OLD.s) : t.map((r, j) => [r[0], id(j), r[1], 1]),
    p: (x.p || []).map(r => [r[0], r[1], Object.fromEntries(t.map((_, j) => [id(j), r[2]?.[j]]))]) };
}

/* 記入例の期日。0DAY は MU の1か月後、UPDATE は3か月後 */
const dues = k => { const t = day(k.to); return t ? { ...k, zero: k.zero || iso(later(t, 1)), upd: k.upd || iso(later(t, 3)) } : k; };
const SAMPLE = (x => total({ v: 4,
  c: x.c.map(r => [...r, 0, 0]), s: x.s.map(r => [...r, 1, 0]),
  p: x.p.map(([n, days, late]) => [n, 1, Object.fromEntries(x.c.map((c, j) => [c[0], days[j]])), late ? 100 : 0]),
  b: x.b.map(([n, v]) => [n, 1, v, 0]), r: x.r.map(([n, v, one]) => [n, 1, v, one, 0]), m: x.m.map(([n, v]) => [n, 1, v, -1]), k: dues(period(OLD.k))
}))(FIRST_DATA);
/* 保存されている内容が前の初期値のままなら、今の初期値に置き換える。人数や期間は残す */
const renew = x => { const d = normalize(x), body = v => JSON.stringify([v.c, v.s, v.p, v.b, v.r, v.m]); 
  // これまでの初期値。工程だけが違う
  const row = (n, ...v) => [n, 1, Object.fromEntries(SAMPLE.c.map((c, j) => [c[0], v[j]])), 0], [both, data, anim, ...rest] = SAMPLE.p, motion = ['モーション・素材', ...anim.slice(1)];
  const plan = row('設計', 6, 3, 1.5, 2), draw = row('デザイン', 8, 4, 2, 4);
  const past = [[both, data, motion, ...rest], [plan, data, draw, motion, ...rest], [plan, draw, motion, ['組み込み・調整', ...data.slice(1)], ...rest]].map(p => ({ ...SAMPLE, p }));
  if (!('zero' in (x.k || {}))) past.push(SAMPLE);
  return [modern(clone(OLD)), ...past].some(v => body(v) === body(d)) ? { ...clone(SAMPLE), k: dues(d.k) } : d; };

/* ---------- 画像 ---------- */
const toData = async url => {
  const r = await fetch(url, { credentials: 'same-origin' }); if (!r.ok) throw new Error('画像を読み込めませんでした');
  const b = await r.blob();
  return new Promise((ok, ng) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = ng; f.readAsDataURL(b); });
};
const toBlob = data => { const [h, b] = data.split(','); return new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: h.slice(5, h.indexOf(';')) }); };
/* 選んだ画像を長辺480pxまで縮めて [名前, データ] にする。どんな形式でも絵として描き直す */
async function shrink(blob) {
  const url = URL.createObjectURL(blob), el = new Image();
  try {
    el.src = url; await el.decode();
    const w = el.naturalWidth || 480, h = el.naturalHeight || 480, z = Math.min(1, 480 / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * z)); c.height = Math.max(1, Math.round(h * z));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(el, 0, 0, c.width, c.height);
    let data = c.toDataURL('image/webp', 0.82);
    if (!data.startsWith('data:image/webp') && data.length > 60000) {   // WebP で書き出せないブラウザ。大きければ JPEG にする
      g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); data = c.toDataURL('image/jpeg', 0.82);
    }
    const ext = { webp: 'webp', png: 'png', jpeg: 'jpg' }[/^data:image\/(\w+)/.exec(data)[1]];
    return [`t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`, data];
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- 保存先 ---------- */
const meta = n => document.querySelector(`meta[name="${n}"]`)?.content || '';
const LIMIT = 28000;   // Content Property は1件 32KB まで。余裕を見て分ける
const weigh = v => JSON.stringify(v).replace(/[^\x00-\x7f]/g, '\\u0000').length;

/*
 * 分類ごとに1つの Content Property（見出し）へ保存する。
 *   ui-est-<キー>-<分類>            { v: 5, d: [行…] }   1件に収まるとき
 *                                   { v: 5, keys: [名前…] } 収まらないとき。行は別の Property に分ける
 *   ui-est-<キー>-<分類>-<印>-<番号>  { d: [行…] }
 * 分けた中身を先に書き、最後に見出しを差し替えるので、途中で失敗しても前の内容が残る。
 *
 * Content Property を書き換えるだけでは、ページは更新扱いにならない。そこで保存のあとにページの新しい版も作る。
 * 本文が同じだと版は増えないため、HTMLマクロの中の目印のコメント（日時と変更した分類）だけを書き換える。
 * notify が true なら、ページのウォッチャーにも通知する。
 */
function confluenceStore(key, notify) {
  const pageId = meta('ajs-page-id') || window.AJS?.params?.pageId;
  if (!pageId || String(pageId) === '0') return null;
  const page = `${meta('ajs-context-path') || window.AJS?.contextPath?.() || ''}/rest/api/content/${pageId}`, root = page + '/property';
  const at = {};   // 分類ごとの { ver, json, keys }
  const fail = (s, t) => Object.assign(new Error(t), { status: s });
  const call = (method, name, body) => send(method, name ? `${root}/${encodeURIComponent(name)}` : root, body);
  const send = async (method, url, body) => {
    const r = await fetch(url, {
      method, credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Atlassian-Token': 'no-check' }, body: body && JSON.stringify(body)
    });
    if (r.ok) return r.status === 204 ? null : r.json();
    throw fail(r.status, r.status === 401 || r.status === 403 ? 'このページの編集権限がないため保存できません' : `Confluenceとの通信に失敗しました（${r.status}）`);
  };
  const get = name => call('GET', name).catch(e => { if (e.status === 404) return null; throw e; });
  const drop = names => Promise.allSettled(names.map(n => call('DELETE', n)));
  const head = p => `ui-est-${key}-${p}`;

  async function readPart(p, again = true) {
    const h = await get(head(p));
    if (!h) { at[p] = { ver: 0, json: null, keys: [] }; return null; }
    const keys = h.value.keys || [];
    let rows = h.value.d;
    if (keys.length) {
      const got = await Promise.all(keys.map(get));
      // 読んでいる間にほかの人が保存すると、分けた中身が入れ替わる。もう一度だけ読み直す
      if (got.some(x => !x)) { if (again) return readPart(p, false); throw new Error(`「${PART_NAME[p]}」を読み込めませんでした`); }
      rows = got.flatMap(x => x.value.d);
    }
    at[p] = { ver: h.version.number, json: JSON.stringify(rows), keys, form: h.value.v };
    return rows;
  }
  async function writePart(p, rows) {
    const a = at[p], name = head(p), bins = [[]];
    for (const r of rows) {
      if (weigh([...bins.at(-1), r]) > LIMIT && bins.at(-1).length) bins.push([]);
      bins.at(-1).push(r);
    }
    const mark = Date.now().toString(36), keys = bins.length > 1 ? bins.map((_, i) => `${name}-${mark}-${i + 1}`) : [];
    try {
      for (let i = 0; i < keys.length; i++) await call('POST', '', { key: keys[i], value: { d: bins[i] } });
      const value = keys.length ? { v: 5, keys } : { v: 5, d: rows };
      const done = a.ver ? await call('PUT', name, { key: name, value, version: { number: a.ver + 1 } }) : await call('POST', '', { key: name, value });
      const was = a.keys;
      at[p] = { ver: done.version.number, json: JSON.stringify(rows), keys, form: 5 };
      await drop(was);
    } catch (e) { await drop(keys); throw e; }
  }
  /* ページの新しい版を作る。本文は読んだままのものを返し、目印のコメント以外は変えない */
  async function touchPage(names, again = true) {
    const c = await send('GET', `${page}?expand=body.storage,version`), body = c.body.storage.value;
    const two = n => String(n).padStart(2, '0'), t = new Date(), id = encodeURIComponent(key).replace(/--+/g, '-');
    const note = `<!-- ui-estimate[${id}] ${iso(t)} ${two(t.getHours())}:${two(t.getMinutes())}:${two(t.getSeconds())} ${names.join('、')} -->`;
    // 目印があれば差し替え、なければこの表の div の直前に入れる
    const at = body.indexOf(`<!-- ui-estimate[${id}] `), end = at < 0 ? -1 : body.indexOf('-->', at) + 3;
    const div = [...body.matchAll(/<div\b[^>]*>/g)].find(m => /\bdata-ui-basic=/.test(m[0]) ? m[0].includes(`data-ui-basic="${key}"`) : key === 'main' && /\bid="ui-basic"/.test(m[0]));
    if (at < 0 && !div) throw new Error('本文にこの表が見つかりません');
    const value = at < 0 ? body.slice(0, div.index) + note + body.slice(div.index) : body.slice(0, at) + note + body.slice(end);
    try {
      await send('PUT', page, { id: String(c.id), type: c.type, title: c.title, version: { number: c.version.number + 1, minorEdit: !notify, message: `UI工数見積もり: ${names.join('、')}` }, body: { storage: { value, representation: 'storage' } } });
    } catch (e) {
      // 読んだあとに本文が編集された。上書きせず、新しい本文でやり直す
      if (e.status === 409 && again) return touchPage(names, false);
      throw e;
    }
  }
  /*
   * 画像は容量が大きいので Content Property には入れず、ページの添付ファイル（ui-estimate-<画像名>）にする。
   * 名前は登録のたびに新しくするので、ほかの人の画像を上書きすることはない。
   */
  const have = new Set(), file = id => 'ui-estimate-' + id, src = id => `${page.replace('/rest/api/content/', '/download/attachments/')}/${file(id)}`;
  async function upload(id, data) {
    const form = new FormData();
    form.append('file', toBlob(data), file(id)); form.append('minorEdit', 'true'); form.append('comment', 'UI工数見積もりの画像');
    const r = await fetch(page + '/child/attachment', { method: 'POST', credentials: 'same-origin', headers: { 'X-Atlassian-Token': 'no-check' }, body: form });
    if (!r.ok) throw fail(r.status, r.status === 401 || r.status === 403 ? '添付ファイルを追加する権限がないため、画像を保存できません' : `画像を保存できませんでした（${r.status}）`);
    have.add(id);
  }
  /* 保存済みの行から使われなくなった画像を消す。「戻す」で復活できるよう、中身を手元に残してから消す */
  async function sweep(pics) {
    const live = (at.s?.json || '') + (at.r?.json || '');
    for (const id of [...have]) {
      if (live.includes(`"${id}"`)) continue;
      try {
        if (!pics.has(id)) pics.set(id, await toData(src(id)));
        const found = await send('GET', `${page}/child/attachment?filename=${encodeURIComponent(file(id))}`);
        for (const x of found.results) await send('DELETE', page.replace(/[^/]+$/, x.id));
        have.delete(id);
      } catch { /* 消せなくても表には影響しない。次の保存でもう一度試す */ }
    }
  }
  const part = (d, p) => p === 'k' ? [d.k] : d[p];
  return {
    shared: true, src, has: id => have.has(id),
    /* 保存済みの内容と違うか。形式を移し替えただけのときも true になる */
    stale: d => !!at.x?.json || PARTS.some(p => at[p] && JSON.stringify(part(d, p)) !== at[p].json),
    async load() {
      const got = await Promise.all(PARTS.map(p => readPart(p)));
      if (got.every(x => x === null)) {
        const v3 = await get('ui-items-' + key);   // 1件にまとめて保存していた前の版
        return v3 ? v3.value : null;
      }
      const d = { v: 4 };
      // 工程が今の形式（5）で保存済みなら、2の項目は移し終わっている。残っていても読まない
      if (!(at.p.form >= 5)) d.x = await readPart('x') || [];
      PARTS.forEach((p, i) => { const v = got[i] ?? part(clone(SAMPLE), p); d[p] = p === 'k' ? v[0] : v; });
      images(d).forEach(id => have.add(id));
      return d;
    },
    /* 変わった分類だけを書く。別々の分類を直した人どうしは、ぶつからない。ページの版を作れなかったときは false を返す */
    async save(d, pics) {
      const hit = [], wrote = [];
      // 画像を先に置く。行だけが先に保存されて、画像のない状態にならないようにする
      for (const id of images(d)) if (!have.has(id) && pics.has(id)) await upload(id, pics.get(id));
      for (const p of PARTS) {
        const rows = part(d, p);
        if (JSON.stringify(rows) === at[p].json) continue;
        // カテゴリの人月や、移してきた基盤の項目が保存できていないのに、工程だけ新しい形にしない
        if (p === 'p' && hit.includes(PART_NAME.c)) { hit.push(PART_NAME.p); continue; }
        if (p === 'p' && at.x?.json && hit.includes(PART_NAME.b)) { hit.push(PART_NAME.p); continue; }
        try { await writePart(p, rows); wrote.push(PART_NAME[p]); } catch (e) { if (e.status !== 409) throw e; hit.push(PART_NAME[p]); }
      }
      if (at.x?.json && at.p.form >= 5) { await drop([...at.x.keys, head('x')]); delete at.x; }
      await sweep(pics);
      const listed = !wrote.length || await touchPage(wrote).then(() => true, () => false);
      if (hit.length) throw new Error(`「${hit.join('、')}」は、ほかの人が先に保存していたため保存していません。「データ」のバックアップで控えてから再読み込みしてください`);
      return listed;
    }
  };
}
function localStore(key) {
  const box = `ui-img-${key}:`;   // 画像は1枚ずつ別に置く
  const read = n => { try { return JSON.parse(localStorage.getItem(n + key)); } catch { return null; } };
  return {
    shared: false, stale: () => false, src: id => localStorage.getItem(box + id) || '', has: id => localStorage.getItem(box + id) !== null,
    async load() { return read('ui-est-') || read('ui-items-'); },
    async save(d, pics) {
      const used = new Set(images(d));
      for (const id of used) if (pics.has(id) && localStorage.getItem(box + id) === null) localStorage.setItem(box + id, pics.get(id));
      localStorage.setItem('ui-est-' + key, JSON.stringify(d));
      for (const n of Object.keys(localStorage)) if (n.startsWith(box) && !used.has(n.slice(box.length))) { pics.set(n.slice(box.length), localStorage.getItem(n)); localStorage.removeItem(n); }
    }
  };
}

/* ---------- 見た目（ライブラリは使わない） ----------
 * 枠と影は使わず、余白と細い線で区切る。色は、数字が青、期限に足りない分が赤、ステータスの点だけ。
 */
const CSS = `
:host{color-scheme:only light;display:block;container-type:inline-size;color:var(--ink);background:#fff;text-align:left;
 --ink:#191c21;--sub:#676d77;--line:#e5e7ea;--edge:#cdd1d7;--soft:#f3f4f6;--num:#1f4fd8;--pale:#a9c0fb;--track:#e4eafb;--bad:#d92d3a;--late:#b4570a;--c:var(--num);
 font:15px/1.5 "Helvetica Neue",Arial,"Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic UI",Meiryo,sans-serif}
*{box-sizing:border-box;min-width:0}h3{margin:0;line-height:1.3;font-weight:700;font-size:16px}[hidden]{display:none!important}
.wrap{max-width:1000px;margin:auto;padding:20px 20px 32px}.wrap>*+*{margin-top:12px}.pane{display:grid;gap:36px;padding-top:16px}
.card+.card{border-top:1px solid var(--line);padding-top:24px}#io{border:0;padding:0}
.flex{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.end{margin-left:auto}.sub{color:var(--sub);font-size:13px;font-weight:400}.num{font-variant-numeric:tabular-nums;white-space:nowrap}
input,select,textarea,button{font:inherit;color:inherit}
button{min-height:40px;padding:4px 14px;border:1px solid var(--edge);border-radius:6px;background:#fff;cursor:pointer;white-space:nowrap}
button:hover{background:var(--soft)}button:disabled{opacity:.4;cursor:default}button.pri{background:var(--num);border-color:var(--num);color:#fff;font-weight:700}button.pri:hover{background:#173fb0}
button.add{border:0;padding:4px 0;color:var(--num);font-weight:700;background:none}button.add:hover{text-decoration:underline}button.x{border:0;background:none;width:40px;padding:0;font-size:20px;color:var(--sub)}button.x:hover{color:var(--bad)}
input[type=text],input[type=number],input[type=date],select,textarea{width:100%;min-height:40px;padding:4px 10px;border:1px solid var(--edge);border-radius:6px;background:#fff}
select{appearance:none;-webkit-appearance:none;padding-right:24px;text-overflow:ellipsis;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6' fill='none' stroke='%23676d77' stroke-width='1.6'%3E%3Cpath d='M1 1l4 4 4-4'/%3E%3C/svg%3E") no-repeat right 9px center/10px 6px}
input[type=number]{text-align:right;font-variant-numeric:tabular-nums;appearance:textfield;-moz-appearance:textfield}input::-webkit-inner-spin-button,input::-webkit-outer-spin-button{appearance:none;margin:0}
input::placeholder{color:var(--sub);opacity:1}
:is(input,select,textarea,button,summary):focus-visible{outline:2px solid var(--num);outline-offset:1px;position:relative;z-index:1}
.ig{display:flex}.ig>*{border-radius:0!important;margin-left:-1px}.ig>:first-child{border-radius:6px 0 0 6px!important;margin-left:0}.ig>:last-child{border-radius:0 6px 6px 0!important}
.ig span{flex:none;display:flex;align-items:center;padding:0 8px 0 0;border:1px solid var(--edge);border-left:0;font-size:13px;color:var(--sub)}.ig input:has(+span){border-right:0}.ig button{flex:0 0 36px;padding:0;font-size:18px;line-height:1;color:var(--sub)}.ig.st input{text-align:center;padding:4px 2px}
.badge{font-size:13px;white-space:nowrap}.ng{color:var(--bad);font-weight:700}.zd{color:var(--late);font-weight:700;font-size:12px}#smp{color:var(--sub);border:1px solid var(--line);border-radius:4px;padding:1px 7px}
/* リリースのタグ: MU は目立たせず、発売後に回る分だけ色を付ける */
.g1{--g:#676d77;--h:#fff;--e:#cdd1d7}.g0{--g:#9a4a06;--h:#fff3e4;--e:#fff3e4}.g2{--g:#0b6b66;--h:#def4f1;--e:#def4f1}
.tag{display:inline-block;min-width:58px;text-align:center;font-size:11px;font-weight:700;line-height:18px;padding:0 6px;border:1px solid var(--e);border-radius:4px;background:var(--h);color:var(--g);white-space:nowrap}
select.rl{font-size:12px;font-weight:700;padding:4px 20px 4px 9px;background-color:var(--h);background-position:right 7px center;color:var(--g);border-color:var(--e)}select.rl.g1{border-color:var(--edge)}.rl option{background:#fff;color:var(--ink)}
/* 工程が0DAYに回せるか */
.sw{appearance:none;-webkit-appearance:none;width:84px;height:40px;margin:0;border-radius:6px;border:1px solid #ecc49c;background:#fff8f0;color:var(--late);cursor:pointer;display:grid;place-items:center;font-size:13px;font-weight:700}
.sw::after{content:"0DAY可"}.sw:checked{background:#fff;border-color:var(--edge);color:var(--ink);font-weight:400}.sw:checked::after{content:"必須"}
/* 進捗: 色は点と帯だけに使い、文字は黒のまま */
.t0{--s:#d3d7dd}.t1{--s:#8f7bea}.t2{--s:#3b8cf5}.t3{--s:#f2a71b}.t4{--s:#ec6a9c}.t5{--s:#1fa870}.ta{--s:#fff}
span.go{display:flex;align-items:center;gap:8px;font-size:14px}span.go::before,.sl span::before{content:"";flex:none;width:10px;height:10px;border-radius:50%;background:var(--s)}span.go.ta::before{border:1px solid var(--edge)}span.go.t0,span.go.ta{color:var(--sub)}
select.go{border-left:5px solid var(--s);padding-left:8px}select.go.ta{border-left:1px solid var(--edge);padding-left:12px}
.sb{display:flex;gap:2px;height:14px;margin:14px 0 12px}.sb i{background:var(--s)}.sl{display:flex;flex-wrap:wrap;gap:6px 26px}.sl span{display:flex;align-items:center;gap:7px;font-size:14px}.sl .none{color:var(--sub)}
/* タブ */
.tabs{display:flex;gap:28px;border-bottom:1px solid var(--line)}.tabs button{border:0;border-radius:0;background:none;padding:6px 0 10px;min-height:44px;color:var(--sub);box-shadow:none}.tabs button:hover{color:var(--ink)}.tabs small{margin-left:6px;font-size:13px}
.tabs [aria-selected=true]{color:var(--ink);font-weight:700;box-shadow:inset 0 -3px var(--ink)}.tabs [aria-selected=true] small{font-weight:400}
/* 概要 */
.big{display:grid;grid-template-columns:1.45fr 1fr 1fr 1.05fr 1.05fr;gap:16px 20px}.big>div{line-height:1.35}.big>div{display:grid;grid-template-rows:46px 42px auto;align-content:start}.big>div>.sub{align-self:end}.big .al{grid-template-rows:20px 68px auto}.big br{display:none}.big>div>b{align-self:end}.big p{line-height:1.5}.big b{white-space:nowrap;font-size:36px;font-weight:700;letter-spacing:-.035em;line-height:1.15;color:var(--num)}.big b small{font-size:14px;font-weight:400;letter-spacing:0;margin-left:4px;color:var(--sub)}.big .cap b{color:var(--ink)}.big .al b{font-size:64px;line-height:1.05}.big .dt b{font-size:25px;letter-spacing:-.02em;line-height:1.5}.big .over b,.over{color:var(--bad)!important}.big .over .sub{color:var(--sub)}.big p{margin:2px 0 0;font-size:13px;color:var(--sub)}.big p.ng{color:var(--bad)}
/* 期間の帯: 左端が開始日。期限を越える分は赤 */
.tl{position:relative;height:34px;margin:52px 0 30px;background:var(--soft)}.tl i{position:absolute;top:0;bottom:0;font:700 12px/34px inherit;font-style:normal;text-align:right;padding-right:7px;overflow:hidden;color:#fff;font-size:12px;line-height:34px}.tl .z{background:repeating-linear-gradient(135deg,#d9dce1 0 2px,transparent 2px 6px)}.tl .a{background:var(--num)}.tl .b{background:var(--pale);color:#12307f}.tl .a.r{background:var(--bad)}.tl .b.r{background:#f6b3b8;color:#8d1620}
.tl u{position:absolute;top:100%;height:7px;border-left:1px solid var(--edge);text-decoration:none;font-size:12px;color:var(--sub);white-space:nowrap}.tl u::after{content:attr(data-l);position:absolute;left:0;top:7px}
.tl em{position:absolute;top:-12px;bottom:0;border-left:2px solid var(--ink);font-style:normal}.tl em::before{content:attr(data-l);position:absolute;bottom:100%;left:-2px;font-size:13px;font-weight:700;white-space:nowrap}.tl em.rt::before{left:auto;right:0}.tl em.now{border-color:var(--sub);border-left-width:1px}.tl em.now::before{font-weight:400;color:var(--sub)}
.w{display:contents}.tb{display:grid;grid-template-columns:minmax(0,1.1fr) 1fr 1fr}.tb>*{display:flex;align-items:center;justify-content:flex-end;padding:10px 0;border-top:1px solid var(--line)}.tb>:nth-child(3n+1){justify-content:flex-start}.tb>:nth-child(-n+3){border:0;padding:0 0 6px;font-size:13px;color:var(--sub)}.tb b{font-size:18px;color:var(--num)}.tb small{font-size:13px;color:var(--sub);margin-left:8px}
.two{display:grid;grid-template-columns:1.1fr 1fr;gap:48px;border-top:1px solid var(--line);padding-top:24px}.two .card{border:0;padding:0}
.ov{display:grid;grid-template-columns:3em minmax(0,1fr) 6.2em 3em;gap:14px;align-items:center;width:100%;text-align:left;border:0;border-radius:0;border-top:1px solid var(--line);background:none;padding:10px 0;min-height:46px}.ov:first-child{border:0}.ov.sum{border-top-color:var(--ink);font-weight:700}.ov b,.ov em{text-align:right;font-style:normal}.ov b{color:var(--num)}.ov b small{font-size:13px}
.mx{display:flex;height:12px!important}.mx .q1{background:var(--num)}.mx .q0{background:#e08a1e;min-width:3px}.mx .q2{background:#0f8f83;min-width:3px}.mx .dn0{background:#c9cdd4}.ba{height:8px;background:var(--track)}.ba i{display:block;height:100%;background:var(--c)}
.fm{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;margin-top:12px}.fm>*{font-size:13px;display:grid;gap:4px;align-content:end}.fm input{font-size:15px}.fm.p8{grid-template-columns:150px;padding:14px 0 6px;margin:0;border-bottom:1px solid var(--line)}
.zl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 14px;margin-top:8px;font-size:14px}.zl:first-child{margin-top:22px}.zl{padding-top:12px;border-top:1px solid var(--line)}.zl .tag{margin-right:6px}.zl .num{text-align:right}.tb>span:not(.num){gap:6px}
/* 一覧 */
.seg{display:flex;gap:20px}.seg button{border:0;padding:0;min-height:36px;color:var(--sub);background:none;font-size:14px}.seg button:hover{color:var(--ink)}.seg [aria-pressed=true]{color:var(--ink);font-weight:700}
#P-p{gap:28px}#P-p>.card{border:0;padding:0}
.all{flex-wrap:nowrap}.all button{padding:4px 10px;font-size:13px}.ct{display:block;color:var(--sub);font-size:12px;line-height:1.3}
.hd{display:flex;flex-wrap:wrap;gap:2px 14px;align-items:baseline;padding-bottom:8px;border-bottom:2px solid var(--ink)}.hd h3{font-size:18px}.hd b{font-size:20px;color:var(--num)}.hd b small,.ro small{font-size:13px}.hd+*,.hd+.row{border-top:0}
.row{display:grid;gap:10px;align-items:center;padding:5px 0;border-top:1px solid var(--line);min-height:48px}.nm .badge{margin-left:10px}.row .v{text-align:right;font-weight:700;color:var(--num)}.row .v small{font-weight:400;font-size:13px;color:var(--sub);margin-left:2px}
.vw .row{grid-template-columns:minmax(0,1fr) auto 88px;gap:20px}.vw .row.tg{grid-template-columns:minmax(0,1fr) 60px 120px 88px}.vw .row.ir{grid-template-columns:minmax(0,1fr) 60px 56px 120px 88px}.vw .row.im{grid-template-columns:minmax(0,1fr) 56px 120px 88px}.vw .row.ib{grid-template-columns:minmax(0,1fr) 120px 88px}.vw .row .v{display:flex;justify-content:flex-end;align-items:baseline}.vw .row .v small{flex:0 0 66px;text-align:left}.vw .row .org{padding-left:3px}.pu{display:none}.vw .row.nv{grid-template-columns:minmax(0,1fr) 60px 0 88px}.vw .q{color:var(--sub);font-size:13px;text-align:right}
.ed .rs{grid-template-columns:minmax(0,1fr) 150px 80px 116px 92px 40px}.ed .rb{grid-template-columns:minmax(0,1fr) 168px 116px 40px}.ed .rr{grid-template-columns:minmax(0,1fr) 128px 92px 116px 92px 40px}
.ch{display:grid;grid-template-columns:minmax(0,1fr) 230px 150px 40px;gap:10px;align-items:end;padding:14px 0 12px;border-top:2px solid var(--ink)}.ch small{display:block;font-size:13px;color:var(--sub);margin-bottom:2px}.ch input[type=text]{font-weight:700;font-size:16px}.f>small{display:none}
.th{min-height:0!important;padding:10px 0 4px!important;font-size:12px;color:var(--sub);align-items:end}.th *{color:var(--sub)!important}.th+.row{border-top:0}.card>.row:first-child{border-top:0}.th.rb>:nth-child(2),.th.rr>:nth-child(2),.th>:last-child{text-align:center}
.pr{grid-template-columns:minmax(0,14em) minmax(0,1fr) 5.4em 3em!important;min-height:34px;padding:0;border:0}.pr>b,.ro{color:var(--num)}.pr output{color:var(--sub);font-size:14px}.pr>:nth-last-child(-n+2):not(.ig){text-align:right}.pg{display:grid;grid-template-columns:1fr 1fr;gap:0 40px}.ed .pr{grid-template-columns:minmax(0,1fr) 122px 2.8em!important;min-height:46px;gap:8px}.ed .pr.th>:nth-child(2){text-align:center}.vw .pr.th>*{white-space:nowrap;justify-self:end}.vw .pr.th>:first-child{justify-self:start}.ro{display:flex;align-items:center;min-height:40px;font-size:20px}.ro small{margin:0 0 0 4px}
.pn{grid-template-columns:minmax(0,1fr) 92px 40px!important}.pn .sw{width:92px}
summary{display:flex;align-items:center;min-height:44px;cursor:pointer;font-size:14px;color:var(--sub);list-style:none}summary::-webkit-details-marker{display:none}summary span::before{content:"";display:inline-block;width:6px;height:6px;border:solid var(--sub);border-width:0 1.5px 1.5px 0;transform:rotate(-45deg);margin:0 10px 1px 2px}[open]>summary span::before{transform:rotate(45deg);margin-bottom:3px}summary b{font-weight:400}details[open]{padding-bottom:12px}
.mv{padding:12px;border:1px solid var(--late);border-radius:6px}.mv select{width:auto}.tx{min-height:130px;font-family:ui-monospace,Consolas,monospace;margin:10px 0}
/* 下に貼り付く合計 */
.wrap>.dock{position:sticky;bottom:0;z-index:2;display:flex;flex-wrap:wrap;gap:4px 24px;align-items:center;margin-top:28px;min-height:56px;padding:8px 0 calc(8px + env(safe-area-inset-bottom,0px));background:#fff;border-top:1px solid var(--edge)}.dock>span{color:var(--sub);font-size:14px}.dock span>b{font-size:20px;color:var(--num);margin-left:4px}.dock small{font-size:13px;font-weight:400;margin-left:2px;color:var(--sub)}.dock button{color:var(--ink)}.dock .pri{color:#fff}
/* 画像 */
.nw,.tw{display:flex;align-items:center;gap:12px}.tw{gap:8px}.nw .nm{flex:1}.pc{flex:none;width:72px;height:42px;min-height:0;padding:0;overflow:hidden;border:1px solid var(--line);border-radius:4px;background:var(--soft)}.pc img{display:block;width:100%;height:100%;object-fit:cover}#P-r .pc img{object-fit:contain}.pc.none{border:0}.pc.lost img{visibility:hidden}
.ed .pc{width:64px;height:40px;border-color:var(--edge);font-size:18px;color:var(--sub);background:#fff}
#pv{border:0;border-radius:10px;padding:16px;width:min(560px,92vw);color:var(--ink);box-shadow:0 20px 60px rgb(0 0 0/.3)}#pv::backdrop{background:rgb(15 18 24/.55)}#pv img{display:block;width:100%;max-height:60vh;object-fit:contain;background:var(--soft);margin:10px 0 0}#pv #pb{margin-top:12px}.rm{color:var(--bad)}#pv .x{margin-right:-8px}
@container (max-width:760px){
 .wrap{padding:14px 14px 0}.pane{gap:28px;padding-top:12px}.two{grid-template-columns:minmax(0,1fr);gap:28px}.two .card+.card{border-top:1px solid var(--line);padding-top:24px}
 .tabs{justify-content:space-between;gap:4px}.tabs button{line-height:1.3;padding:4px 2px 8px}.tabs small{display:block;margin:0;font-size:12px}
 .big{grid-template-columns:1fr 1fr;gap:16px 12px}.big>div{grid-template-rows:20px 46px auto}.big .al{grid-column:1/3;grid-template-rows:20px 70px auto}.big .al b{font-size:62px}.big b{font-size:36px}.tl u.odd{display:none}
 .ov{grid-template-columns:2.4em minmax(0,1fr) 6em 2.8em;gap:10px}.sl{gap:6px 20px}.seg{justify-content:space-between}.hd .sub:not(b *){order:3;flex-basis:100%}
 .vw .row{grid-template-columns:minmax(0,1fr) auto 80px;gap:12px}.vw .row:is(.tg,.ir){grid-template-columns:minmax(0,1fr) 58px 62px 80px;gap:10px}.vw .row:is(.ib,.im){grid-template-columns:minmax(0,1fr) 62px 80px}.vw .row .v{display:block}.vw .row .v .pu{display:inline}.vw .row.nv{grid-template-columns:minmax(0,1fr) 58px 80px}.vw .row.nv .v{display:none}
 .vw .row.tg.hi{grid-template-columns:60px minmax(0,1fr) 62px 80px;gap:2px 10px;padding:8px 0}.vw .row.nv.hi{grid-template-columns:60px minmax(0,1fr) 80px}.hi .nw{display:contents}.hi .pc{width:60px;height:38px;grid-row:1/3;grid-column:1}.hi .nm{grid-row:1;grid-column:2}.hi .tag{grid-row:2;grid-column:2;justify-self:start}.hi .v{grid-row:1/3;grid-column:3}.hi .go{grid-row:1/3;grid-column:4}.nv.hi .go{grid-column:3}.ed .pc{width:56px}.row .org{display:block;line-height:1.2;margin:0}
 .th:not(.pr,.pn){display:none}.f>small{display:block;font-size:12px;color:var(--sub);line-height:1.5}
 .ed .rs{grid-template-columns:minmax(0,1fr) 68px 126px;gap:4px 8px;padding:12px 0}.rs select:not(.go,.rl){padding:4px 22px 4px 8px}.rs>.t{grid-column:1/3}.w .rl{width:84px}.rs>.w{grid-column:3;grid-row:1;display:flex;justify-content:space-between;align-items:center}
 .ed .rr{grid-template-columns:114px minmax(0,1fr) 84px 36px;gap:4px 8px;padding:12px 0}.rr>.t{grid-column:1/3}.rr>.rl{grid-column:3;grid-row:1}.rr>.x{grid-column:4;grid-row:1}.rr>:nth-child(4){grid-column:3/5}.rr .st button{flex-basis:32px}.rr .ig:not(.st) input{padding:6px 4px}
 .ed .rb{grid-template-columns:minmax(0,1fr) 72px 40px;gap:4px 8px;padding:12px 0}.rb>.t{grid-column:1/3}.rb>.x{grid-column:3;grid-row:1}.rb>:nth-child(2){max-width:190px}.rb>:nth-child(3){grid-column:2/4}
 .ch{grid-template-columns:minmax(0,1fr) 116px 40px}.ch>:first-child{grid-column:1/3}.ch>.x{grid-column:3;grid-row:1}.ch>.pf{grid-column:1;grid-row:2}.ch>.pe{grid-column:2/4;grid-row:2}
 .pr{grid-template-columns:minmax(0,1fr) 40px 5.4em 2.6em!important;gap:6px!important}.pg{grid-template-columns:minmax(0,1fr)}.pg>.th+.th{display:none}
 .wrap>.dock{gap:2px 14px}.dock span>b{font-size:18px}.dock small,.vw .q{display:none}.dock button{padding:4px 12px}
}
.big .sp{display:flex;flex-wrap:wrap;gap:4px 10px;margin-top:8px}.sp>span{display:inline-flex;align-items:center;gap:5px}.big .sp b{font-size:15px;letter-spacing:0;line-height:1.5}.big .sp .tag{min-width:0;padding:0 5px}
.pq{display:inline-flex;margin-top:24px;border:1px solid var(--edge);border-radius:6px;overflow:hidden}.pq[hidden]{display:none}.pq button{border:0;border-radius:0;min-height:34px;padding:0 18px;background:none;color:var(--sub);font-size:14px;font-weight:700}.pq button+button{border-left:1px solid var(--edge)}.pq [aria-pressed=true]{background:var(--ink);color:#fff}.pq button:focus-visible{outline-offset:-3px}
.bx{--n:var(--l);position:relative;display:grid;gap:8px;margin:calc(48px + var(--n)*34px) 0 30px}.bx .tl{margin:0;height:28px}
.tl .q1{background:var(--num)}.tl .q0{background:#e08a1e;min-width:3px}.tl .q2{background:#0f8f83;min-width:3px}.tl .ex{top:auto;height:9px;background:var(--bad);border-top:2px solid #fff}
.bx u{position:absolute;top:100%;height:7px;border-left:1px solid var(--edge);text-decoration:none;font-size:12px;color:var(--sub);white-space:nowrap}.bx u::after{content:attr(data-l);position:absolute;left:0;top:7px}
.bx em{--n:var(--l);--f:var(--num);position:absolute;top:calc(-8px - var(--n)*34px);bottom:-4px;width:3px;margin-left:-2px;background:var(--f);box-shadow:0 0 0 1px #fff;font-style:normal}.bx .f0{--f:#c9730f}.bx .f2{--f:#0f8f83}.bx em::before{content:attr(data-l);position:absolute;bottom:100%;left:0;padding-bottom:2px;white-space:pre;font-size:13px;line-height:15px;font-weight:700;color:var(--f)}.bx .rt::before{left:auto;right:0;text-align:right}
@container (max-width:760px){.bx,.bx em{--n:var(--m)}.bx u.odd{display:none}}
.du{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px 40px;margin:48px 0 8px}.dl{display:grid;grid-template-columns:repeat(3,auto);justify-content:start;gap:8px 26px}.dn{grid-column:1/4;display:flex;align-items:center;gap:10px}.dn b{font-size:15px}.dl>span{line-height:1.3}.dl>span small{display:block;font-size:12px;color:var(--sub);font-weight:400}.dl>span b{font-size:18px;color:var(--num)}.dl>.ng b{color:var(--bad)}.dl>p{grid-column:1/4;font-size:13px}
@container (max-width:760px){.du{grid-template-columns:minmax(0,1fr);gap:14px}.dl{grid-template-columns:minmax(0,1fr) 62px 50px;justify-content:stretch;gap:8px 10px;align-items:center}.dl>span{text-align:right}.dn{grid-column:auto;flex-wrap:wrap;gap:0 8px}.dl>p{grid-column:2/4;text-align:right}}
@container (max-width:360px){.big .dt b{font-size:22px}.big .dt p{white-space:normal;word-break:keep-all}.ch{grid-template-columns:minmax(0,1fr) 72px 40px}}
@media print{button:not(.ov,.pq [aria-pressed=true]),.dock{display:none!important}.pane[hidden]{display:grid!important}}
`;

const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const f1 = n => n.toFixed(1), f2 = n => n.toFixed(2), short = (n, k = 2) => String(round(n, k));

function mount(host) {
  if (host.shadowRoot) return;
  const key = host.dataset.uiBasic || 'main';
  const store = confluenceStore(key, 'notify' in host.dataset) || localStore(key);
  const root = host.attachShadow({ mode: 'open' });
  let d = clone(SAMPLE), last = JSON.stringify(d), saved = last, undo = [], busy = false;
  let tab = 'o', edit = false, out = {};   // 表示中のタブ、編集中か、計算結果を書く要素
  let pp = 0;   // 概要の帯と余裕をどちらで出すか: 0 P50 / 1 P80
  let flat = false, sort = 'cat', down = false;   // 画面の一覧: 並び替えの項目、降順か。カテゴリのときだけカテゴリごとの枠に分け、ほかは1列(flat)に並べる
  const open = new Set();   // 工程を開いているカテゴリ

  /* ---------- 部品 ---------- */
  // data-p は書き込み先、data-k は値の種類
  const inp = (p, v, l, k = 'num', ph = '') => `<input type="number" inputmode="decimal" min="0" step="any" data-p="${p}" data-k="${k}" value="${v}" placeholder="${ph}" aria-label="${esc(l)}">`;
  const unit = (p, v, l, u, k) => `<div class="ig">${inp(p, v, l, k)}<span>${u}</span></div>`;
  const step = (p, v, l, u, k, ph) => `<div class="ig st"><button data-a="step" data-by="-1" aria-label="${esc(l)}を減らす">−</button>${inp(p, v, l, k, ph)}${u ? `<span>${u}</span>` : ''}<button data-a="step" data-by="1" aria-label="${esc(l)}を増やす">＋</button></div>`;
  const text = (p, v, l) => `<input class="t" type="text" data-p="${p}" data-k="text" value="${esc(v)}" placeholder="${l}" aria-label="${l}">`;
  const sw = (p, on, l) => `<input type="checkbox" class="sw" data-p="${p}" data-k="late" ${on ? 'checked' : ''} aria-label="${esc(l)}はMUまでに必須">`;
  const tag = v => `<span class="tag g${v}">${TAG[v]}</span>`;
  const rel = (p, v, l) => `<select class="rl g${v}" data-p="${p}" data-k="rel" aria-label="${esc(l)}のリリース">${[1, 0, 2].map(x => `<option value="${x}"${x === v ? ' selected' : ''}>${TAG[x]}</option>`).join('')}</select>`;
  const pick = (p, v, l, opts) => {
    if (!edit) return `<span class="go" data-v="${v}">${opts.find(x => x[0] === v)?.[1] ?? v + '%'}</span>`;
    const o = opts.some(x => x[0] === v) ? opts : [...opts, [v, v + '%']].sort((a, b) => a[0] - b[0]);
    return `<select class="go" data-p="${p}" data-k="go" aria-label="${esc(l)}の進捗">${o.map(x => `<option value="${x[0]}"${x[0] === v ? ' selected' : ''}>${x[1]}</option>`).join('')}</select>`;
  };
  // 編集中の見出し。広い画面では表の見出し行、狭い画面では入力欄ごとの見出しになる
  const cap = (l, h) => `<div class="f"><small>${l}</small>${h}</div>`;
  const heads = (cls, L) => edit ? `<div class="row th ${cls}">${L.map(l => `<span>${l}</span>`).join('')}</div>` : '';
  const kill = (c, n, l) => `<button class="x" data-a="del" data-t="${c}" data-n="${n}" aria-label="${esc(l)}を削除">×</button>`;
  const o = (k, tag = 'span', cls = 'num') => `<${tag} class="${cls}" data-o="${k}"></${tag}>`;
  // 画像。見るときは1枚でもある一覧だけに出す。編集中はいつでも登録できる
  const pics = new Map(), pic = (c, n) => {
    const id = d[c][n][5], l = esc(d[c][n][0] || '名前なし');
    if (!edit && !d[c].some(q => q[5])) return '';
    if (!id) return edit ? `<button class="pc" data-a="pic" data-t="${c}" data-n="${n}" aria-label="${l}の画像を登録" title="画像を登録">＋</button>` : '<span class="pc none"></span>';
    return `<button class="pc" data-a="pic" data-t="${c}" data-n="${n}" aria-label="${l}の画像"><img src="${esc(pics.get(id) || store.src(id))}" alt="" loading="lazy" decoding="async"></button>`;
  };
  const named = (c, n, l) => `<div class="t tw">${pic(c, n)}${text(`${c}.${n}.0`, d[c][n][0], l)}</div>`;
  const name = (c, r, late) => `<div class="nm" title="${esc(HINT[c]?.[r[0]] || '')}">${esc(r[0] || '名前なし')}${late ? '<span class="badge zd">0DAY可</span>' : ''}</div>`;
  const date = (p, l) => `<label>${l}<input type="date" data-p="k.${p}" data-k="date" value="${d.k[p]}" max="9999-12-31"></label>`;
  const field = (p, l, u, k = 'num') => `<label>${l}${unit('k.' + p, d.k[p], l, u, k)}</label>`;

  root.innerHTML = `<style>${CSS}</style><div class="wrap" id="w">
<div class="flex"><span class="badge" id="smp">記入例</span><span class="flex end"><span id="msg" class="sub" role="status"></span><button data-a="io" aria-label="データの書き出しと読み込み">データ</button><button class="pri" data-a="save" id="save" hidden>保存</button><button data-a="edit" id="ed">編集</button></span></div>
<div class="card" id="io" hidden><textarea class="tx" id="tx" aria-label="データ"></textarea><div class="flex"><button data-a="csv">表をコピー</button><button data-a="json">バックアップ</button><button data-a="load">復元</button><button data-a="reset">初期化</button></div></div>
<div class="tabs" role="tablist">${[['o', '概要'], ...CAT].map(([c, t]) => `<button role="tab" data-a="tab" data-t="${c}">${t}<small class="num" id="ts-${c}"></small></button>`).join('')}</div>
${['o', ...CAT.map(c => c[0])].map(c => `<div class="pane" id="P-${c}"></div>`).join('')}
<div class="dock" id="dock"><span id="kl">残り</span><span>P50 <b class="num" id="k5"></b></span><span>P80 <b class="num" id="k8"></b></span><span class="flex end"><button data-a="undo" id="undo">戻す</button><button class="pri" data-a="edit" id="fin">完了</button></span></div>
<input type="file" id="pf" accept="image/*" hidden><dialog id="pv" aria-labelledby="pn"><div class="flex"><h3 id="pn"></h3><button class="x end" data-a="shut" aria-label="閉じる">×</button></div><img id="pi" alt=""><div class="flex" id="pb"><button data-a="swap">差し替え</button><button class="rm" data-a="unpic">削除</button></div></dialog></div>`;
  const $ = id => root.getElementById(id), rows = s => [...root.querySelectorAll(s)];

  /* ---------- 画面を組み立てる ---------- */
  const overview = () => `<div class="card">${o('fin', 'div', 'big')}<div class="pq num" id="pq" role="group" aria-label="見積もりの余裕">${['P50', 'P80'].map((t, i) => `<button data-a="pick" data-v="${i}">${t}</button>`).join('')}</div><div class="tl num" data-o="tl"></div></div>
${edit ? `<div class="card"><h3>メンバーの人月</h3><div class="fm">${date('from', '開始日')}${date('to', '終了日（MU）')}${date('zero', '0DAYの期日')}${date('upd', 'UPDATEの期日')}${field('ppl', 'デザイナーの人数', '人')}<label>メンバーの人月${unit('k.cap', d.k.cap || '', 'メンバーの人月', '人月')}</label>${field('dpm', '1人月の日数', '日', 'pos')}</div></div>` : ''}
<div class="card"><h3>画面のステータス <span class="sub num" data-o="sn"></span></h3><div class="sb" data-o="sb"></div><div class="sl num" data-o="sl"></div></div>
<div class="two"><div class="card"><h3>残りの人月と進捗</h3><div>${CAT.map(([c, t]) => `<button class="ov" data-a="tab" data-t="${c}"><span>${t}</span><div data-o="cb.${c}"></div><b class="num" data-o="cv.${c}"></b><em class="num" data-o="cg.${c}"></em></button>`).join('')}<div class="ov sum"><span>全体</span><div data-o="cb.o"></div><b class="num" data-o="cv.o"></b><em class="num" data-o="cg.o"></em></div></div>
  </div>
 <div class="card"><h3>工数</h3><div class="tb" data-o="tb" style="margin-top:6px"></div><div data-o="zl"></div></div></div>`;

  const line = ([q, n]) => edit
      ? `<div class="row rs">${named('s', n, '画面名')}${cap('カテゴリ', `<select data-p="s.${n}.1" data-k="cat" aria-label="${esc(q[0])}のカテゴリ">${d.c.map(x => `<option value="${x[0]}"${x[0] === q[1] ? ' selected' : ''}>${esc(x[1] || '名前なし')}</option>`).join('')}</select>`)}${cap('画面数', unit(`s.${n}.2`, q[2], q[0] + 'の画面数', '枚'))}${cap('進捗', pick(`s.${n}.4`, q[4], q[0], STAGE))}<div class="w">${rel(`s.${n}.3`, q[3], q[0])}${kill('s', n, q[0])}</div></div>`
      : `<div class="row tg${flat ? '' : ' nv'}${d.s.some(x => x[5]) ? ' hi' : ''}"><div class="nw">${pic('s', n)}${name('s', [q[2] === 1 ? q[0] : `${q[0]} ×${short(q[2])}`]).replace(/<\/div>$/, flat ? `<small class="ct">${esc(d.c.find(c => c[0] === q[1])[1] || '名前なし')}</small></div>` : '</div>')}</div>${tag(q[3])}<div class="v num"${flat ? ` data-o="s.${n}"` : ''}></div>${pick(`s.${n}.4`, q[4], q[0], STAGE)}</div>`;
  const SORT = [['cat', 'カテゴリ'], ['name', '画面名'], ['pm', '人月'], ['go', '進捗']];
  /* 選んだ項目で並べる。同じ値どうしは登録順のまま */
  function sorted() {
    const L = d.s.map((q, n) => [q, n]), r = calcAll(d);
    const by = { name: (a, b) => a[0][0].localeCompare(b[0][0], 'ja', { numeric: true }), pm: (a, b) => both(r.left.p[a[1]]) - both(r.left.p[b[1]]), go: (a, b) => a[0][4] - b[0][4] }[sort];
    return L.sort((a, b) => (down ? -1 : 1) * by(a, b));
  }
  const HS = ['画像と画面名', 'カテゴリ', '画面数', '進捗', 'リリース'];
  const bar = () => `<div class="seg" role="group" aria-label="並び替え">${SORT.map(([k, t]) => `<button data-a="sort" data-v="${k}" aria-pressed="${sort === k}">${t}${sort === k ? down ? ' ▼' : ' ▲' : ''}</button>`).join('')}</div>`;
  const screens = () => bar() + `<div id="cg" class="mv flex" hidden></div>` + (flat ? `<div class="card">${heads('rs', HS)}${sorted().map(line).join('')}${edit ? `<button class="add" data-a="new" data-t="s" data-id="${d.c[0][0]}" style="margin-top:8px">＋ 画面</button>` : ''}</div>` : d.c.map((c, j) => {
    const own = d.s.map((q, n) => [q, n]).filter(([q]) => q[1] === c[0]);
    return `<div class="card">` + (edit
      ? `<div class="ch"><div><small>カテゴリ名</small>${text(`c.${j}.1`, c[1], 'カテゴリ名')}</div><div class="pf"><small>1画面の人月 P50</small><b class="ro num" data-o="cp.${j}"></b></div><div class="pe"><small>1画面の人月 P80</small>${inp(`c.${j}.2`, short(c[3] * c[2], 3), c[1] + ' 1画面のP80', 'p80')}</div>${kill('c', j, c[1])}</div>`
      : `<div class="hd"><h3>${esc(c[1] || '名前なし')}</h3>${o('ci.' + j, 'span', 'sub num')}<b class="num end" data-o="c.${j}"></b></div>`) +
      `<details data-c="${c[0]}"${open.has(c[0]) ? ' open' : ''}><summary><span>工程の日数</span><b class="num end" data-o="cd.${j}"></b></summary>` + (edit
        ? `<div class="pg">${[0, 1].map(() => '<div class="row pr th"><span>工程名</span><span>1画面の日数</span><span>人月</span></div>').join('')}${d.p.map((r, n) => `<div class="row pr">${name('p', r, r[3])}${step(`p.${n}.2.${c[0]}`, short(r[2][c[0]]), `${c[1]}の${r[0]}の日数`, '', 'days')}<output class="num" data-o="p.${n}.${c[0]}"></output></div>`).join('')}</div>`
        : `<div class="row pr th"><span>工程名</span><span></span><span>1画面の日数</span><span>人月</span></div>${d.p.map((r, n) => r[2][c[0]] > 0 ? `<div class="row pr">${name('p', r, r[3])}<div class="ba" style="${r[3] ? '--c:var(--late)' : ''}"><i data-w="${n}.${c[0]}"></i></div><b class="num">${short(r[2][c[0]])}日</b><output class="num" data-o="p.${n}.${c[0]}"></output></div>` : '').join('')}`) + `</details>` +
      heads('rs', HS) + own.map(line).join('') + (edit ? `<button class="add" data-a="new" data-t="s" data-id="${c[0]}" style="margin-top:8px">＋ 画面</button>` : '') + '</div>';
  })[down ? 'reverse' : 'slice']().join('')) + (edit ? `<div class="flex">${flat ? '' : '<button class="add" data-a="new" data-t="c">＋ カテゴリ</button>'}<button data-a="bulk">まとめて貼り付け</button><span class="flex all"><span class="sub">全画面を</span>${[1, 0, 2].map(v => `<button data-a="rel" data-v="${v}">${TAG[v]}</button>`).join('')}</span></div>
<div class="card" id="bk" hidden><textarea class="tx" id="bt" aria-label="画面のまとめて貼り付け" placeholder="画面名　カテゴリ　数"></textarea><button class="pri" data-a="bulkadd">追加</button></div>` : '') +
    (edit && !flat ? `<div class="card"><h3 style="margin-bottom:8px">工程の種類</h3>${heads('pn', ['工程名', '0DAY'])}${d.p.map((r, n) => `<div class="row pn">${text(`p.${n}.0`, r[0], '工程名')}${sw(`p.${n}.3`, !r[3], r[0])}${kill('p', n, r[0])}</div>`).join('')}<button class="add" data-a="new" data-t="p" style="margin-top:8px">＋ 工程</button></div>` : '');

  const IH = { b: ['日数', '進捗'], r: ['個数', '1個の日数', '進捗'], m: ['作業量に対する割合', '進捗'] };
  const items = (c, t) => `<div class="card"><div class="hd"><h3>${t}</h3>${c === 'm' ? '' : o('x.' + c, 'span', 'sub num')}<b class="num end" data-o="t.${c}"></b></div>` + (edit && c !== 'm' ? `<div class="fm p8">${field(c === 'b' ? 'ob' : 'or', 'P80（P50の何倍）', '倍', 'pos')}</div>` : '') + heads(c === 'r' ? 'rr' : 'rb', [c === 'r' ? '画像と項目名' : '項目名', ...IH[c], ...c === 'r' ? ['リリース'] : []]) + d[c].map((r, n) => edit
    ? c === 'r' ? `<div class="row rr">${named('r', n, '項目名')}${cap(IH.r[0], step(`r.${n}.2`, r[2], r[0] + 'の個数', ''))}${cap(IH.r[1], unit(`r.${n}.3`, r[3], r[0] + ' 1個の日数', '日'))}${cap(IH.r[2], pick(`r.${n}.4`, r[4], r[0], STEP))}${rel(`r.${n}.1`, r[1], r[0])}${kill('r', n, r[0])}</div>`
      : `<div class="row rb">${text(`${c}.${n}.0`, r[0], '項目名')}${cap(IH[c][0], step(`${c}.${n}.2`, r[2], r[0], c === 'm' ? '%' : '日'))}${cap(IH[c][1], pick(`${c}.${n}.3`, r[3], r[0], c === 'm' ? AUTO : STEP))}${kill(c, n, r[0])}</div>`
    : `<div class="row i${c}${c === 'r' ? ' tg' + (d.r.some(x => x[5]) ? ' hi' : '') : ''}">${c === 'r' ? `<div class="nw">${pic(c, n)}${name(c, r)}</div>${tag(r[1])}` : name(c, r)}${c === 'b' ? '' : `<span class="q num">${short(r[2])}${c === 'r' ? '個' : '%'}</span>`}<div class="v num" data-o="${c}.${n}"></div>${pick(`${c}.${n}.${AT[c]}`, r[AT[c]], r[0], c === 'm' ? AUTO : STEP)}</div>`).join('') +
    (edit ? `<button class="add" data-a="new" data-t="${c}" style="margin-top:8px">＋ 項目</button>` : '') + '</div>';

  /* 描き直しても、見ている位置を動かさない。描き直す間は高さを縮めず、操作中のプルダウンやチェックは同じ高さに戻す */
  function hold(draw) {
    const w = $('w'), e = root.activeElement, key = e?.matches('select[data-p],input[type=checkbox][data-p]') ? `[data-p="${e.dataset.p}"]` : '', y = key && e.getBoundingClientRect().top;
    const view = [document.scrollingElement];
    for (let n = host; n; n = n.parentElement || n.getRootNode().host) if (n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY)) view.unshift(n);
    const was = view.map(n => n.scrollTop), back = () => view.forEach((n, i) => { if (n.scrollTop !== was[i]) n.scrollTop = was[i]; });
    w.style.minHeight = w.offsetHeight + 'px';
    draw(); back();
    const t = key && root.querySelector(key);
    if (t && t.offsetHeight) {
      if (t !== root.activeElement) t.focus({ preventScroll: true });
      const gap = t.getBoundingClientRect().top - y;
      if (Math.abs(gap) > 1) { view[0].scrollTop += gap; was[0] = view[0].scrollTop; }
    }
    requestAnimationFrame(() => { back(); w.style.minHeight = ''; });
  }
  function render() { hold(build); }
  function build() {
    $('P-o').innerHTML = overview(); $('P-p').innerHTML = screens();
    for (const [c, t] of CAT.slice(1)) $('P-' + c).innerHTML = items(c, t);
    out = {}; for (const e of rows('[data-o]')) out[e.dataset.o] = e;
    $('w').className = 'wrap ' + (edit ? 'ed' : 'vw');
    $('ed').textContent = edit ? '完了' : '編集'; $('ed').className = edit ? 'pri' : '';
    show(); paint();
  }
  function show() {
    rows('.pane').forEach(p => { p.hidden = p.id !== 'P-' + tab; });
    rows('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab));
    $('dock').hidden = tab === 'o' && !edit; $('undo').hidden = $('fin').hidden = !edit;
  }

  /* 期間の帯。日付が決まっていれば横軸は月、なければメンバーの人月。幅は指定した期間に固定し、収まらない見積もりは右端で切って赤くする */
  /* 月の目盛り。end は zero からの日数 */
  function ticks(zero, end) {
    const n = end / 30.4, by = n > 60 ? 12 : n > 24 ? 6 : n > 13 ? 3 : 1, w = v => v / end * 100;
    let h = '';
    for (let i = zero.getDate() === 1 ? 0 : 1, c = 0; ; i++) {
      const t = new Date(zero.getFullYear(), zero.getMonth() + i, 1), v = gapDays(zero, t);
      if (v >= end || i > 700) return h;
      if (t.getMonth() % by) continue;
      if (w(v) < 95) h += `<u class="${c++ % 2 && n > 6 ? 'odd' : ''}" style="left:${w(v)}%" data-l="${t.getMonth() === 0 || by === 12 ? (by === 12 ? t.getFullYear() : String(t.getFullYear()).slice(2)) + '年' : ''}${by === 12 ? '' : t.getMonth() + 1 + '月'}"></u>`;
    }
  }
  /* P50 か P80 の帯（ボタンで切り替え）。MU・0DAY・UPDATE で塗り分け、期日には同じ色の線を立てる。自分の期日を越えた部分は下側を赤くする */
  function lanes(r, L, fin) {
    const zero = day(d.k.from), x = v => gapDays(zero, v), now = x(r.start), at = q => q.date ? x(q.date) + 1 : 0, last = Math.max(...L.map(at)), stop = [0, 1].map(i => L.map(q => x(fin(q.need[i]))));
    const end = Math.max(last, Math.min(last * 1.25, Math.max(...stop[1]))), w = v => Math.min(100, v / end * 100), md = t => `${t.getMonth() + 1}/${t.getDate()}`;
    const bar = (from, to, c) => w(to) - w(from) > 1e-9 ? `<i class="${c}" style="left:${w(from)}%;width:${w(to) - w(from)}%"></i>` : '';
    const track = i => `<div class="tl">${now > 0 ? `<i class="z" style="left:0;width:${w(now)}%"></i>` : ''}${L.map((q, n) => {
      const a = n ? Math.max(now, ...stop[i].slice(0, n)) : now, b = Math.max(a, stop[i][n]), due = at(q);
      return bar(a, b, 'q' + q.t) + (due && b > due + 0.5 ? bar(Math.max(a, due), b, 'ex') : '');
    }).join('')}</div>`;
    // 期日の名前は、近いものどうしが重ならないよう段をずらす。広い画面と狭い画面で、重なる近さが違う
    const level = near => { const put = []; return L.map(q => { if (!q.date) return 0; const p = w(at(q)); const lv = Math.max(-1, ...put.filter(z => Math.abs(z[0] - p) < near).map(z => z[1])) + 1; put.push([p, lv]); return lv; }); };
    const wide = level(8), thin = level(24);
    const flag = L.map((q, n) => q.date ? `<em class="f${q.t}${w(at(q)) > 20 ? ' rt' : ''}" style="left:${w(at(q))}%;--l:${wide[n]};--m:${thin[n]}" data-l="${TAG[q.t]}&#10;${md(q.date)}"></em>` : '').join('');
    const spare = (q, i) => { const v = q.have - q.need[i], ng = v <= -0.05; return `<span class="num${ng ? ' ng' : ''}"><small>${ng ? '不足' : '余裕'}</small><b>${f1(Math.abs(v))}</b></span>`; };
    return `<div class="bx num" style="--l:${Math.max(...wide)};--m:${Math.max(...thin)}">${track(pp)}${flag}${ticks(zero, end)}</div>${L.length < 2 ? '' : `
<div class="du">${L.map(q => `<div class="dl"><div class="dn">${tag(q.t)}<b class="num">${q.date ? `${q.date.getFullYear()}/${md(q.date)}` : '未設定'}</b></div>${q.wrong ? '<p class="ng">前の期日より前の日付</p>' : q.date ? spare(q, pp) + `<span class="num${q.odds < 50 ? ' ng' : ''}"><small>期待値</small><b>${q.odds}%</b></span>` : '<p class="sub">編集で期日を入力</p>'}</div>`).join('')}</div>`}`;
  }
  function ruler(r, span, fin) {
    // 0DAY・UPDATE は、期日があるか、回した工数があるときだけ並べる
    const more = r.due.filter((q, i) => !i || q.date || add(CAT.map(([c]) => r.cat[c][i])) > 1e-9);
    if (span && r.len) return lanes(r, more, fin);
    const zero = span ? day(d.k.from) : 0, x = v => span ? gapDays(zero, v) : v, last = day(d.k.to), md = t => `${t.getMonth() + 1}/${t.getDate()}`;
    const now = span ? x(r.start) : 0, a = span ? x(fin(r.rest[0])) : r.rest[0], b = span ? x(fin(r.rest[1])) : r.rest[1];
    const limit = r.cap > 0 ? span && last ? x(last) + 1 : r.avail : 0, end = limit || Math.max(a, b, 0.1), w = v => v / end * 100;
    const bar = (p, q, c, t) => {
      const e = Math.min(q, end), late = limit > 0 && q > limit + (span ? 0.5 : 0.05);
      return e - p > 1e-9 ? `<i class="${c}${late ? ' r' : ''}" style="left:${w(p)}%;width:${w(e - p)}%">${w(e - p) > 11 ? t : ''}</i>` : '';
    };
    let marks = '';
    if (span) {
      marks += ticks(zero, end);
      if (now > 0 && now < end && (!limit || Math.abs(w(limit - now)) > 25)) marks += `<em class="now" style="left:${w(now)}%" data-l="今日"></em>`;
    }
    if (limit > 0) marks += `<em class="${w(limit) > 40 ? 'rt' : ''}" style="left:${Math.min(99.7, w(limit))}%" data-l="${span && last ? md(last) + ' 終了' : 'メンバーの人月'}"></em>`;
    return (now > 0 ? `<i class="z" style="left:0;width:${Math.min(100, w(now))}%"></i>` : '') + bar(now, a, 'a', 'P50') + bar(a, b, 'b', 'P80') + marks;
  }

  /* ---------- 計算結果だけ書き換える ---------- */
  function paint() {
    total(d);
    const r = calcAll(d), k = d.k, M = k.dpm, set = (id, h) => { const e = out[id]; if (e && e.html !== h) { e.innerHTML = h; e.html = h; } };
    const mo = v => r.rate > 0 ? v / r.rate : 0, whole = v => v > 100 - 1e-6 ? 100 : Math.min(99, Math.round(v));
    const pct = c => { const t = both(r.cat[c]); return t > 0 ? (1 - both(r.leftCat[c]) / t) * 100 : 0; }, all = r.done * 100;
    // メンバーの人月に収まるか。端数の差は収まるとみなす
    const over = v => r.cap > 0 && v - r.avail >= 0.05;
    const go = r.done > 1e-9, ymd = t => `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()}`;
    // 残りを大きく、進んだ分があれば元の値を横に小さく出す
    const of = (a, b, u, f) => b - a > 1e-9 ? `${f(a)}<small class="sub pu">${u}</small><small class="sub org"> / ${f(b)}${u}</small>` : `${f(b)}<small class="sub">${u}</small>`;
    // 概要
    const span = r.start && r.rate > 0 && r.rest[1] / r.rate < 600, fin = v => later(r.start, v / r.rate), begun = r.cap - r.avail > 0.05;
    // 終了日。日付が決まっていないときは、かかる月数を出す
    const need = (v, t) => `<div class="dt${over(v) ? ' over' : ''}"><span class="sub">${t}の終了${span ? '日' : '期間'}</span><br><b class="num">${v <= 0 ? '完了' : span ? ymd(fin(v)) : r.rate > 0 ? `${f1(mo(v))}<small>か月</small>` : '—'}</b><p class="num">${go ? '残り ' : ''}${f1(v)}人月${span && v > 0 ? `　${f1(mo(v))}か月` : ''}</p>${r.cap > 0 ? `<p class="num${over(v) ? ' ng' : ''}">${over(v) ? '不足' : '余裕'} ${f1(Math.abs(r.avail - v))}人月</p>` : ''}</div>`;
    const wrong = day(k.from) && day(k.to) && !r.len;
    const odds = r.chance;
    const sum = c => add(CAT.map(([x]) => both(c[x]))) / M, whole0 = sum(r.cat), rest0 = sum(r.leftCat);
    // 工数の合計の内訳。0DAY か UPDATE に回したものがあるときだけ出す
    const part = [1, 0, 2].map((t, i) => [t, add(CAT.map(([c]) => r.cat[c][i])) / M]).filter(q => q[1] > 1e-9);
    const split = part.some(q => q[0] !== 1) ? `<p class="sp num">${part.map(([t, v]) => `<span>${tag(t)}<b>${f1(v)}</b></span>`).join('')}</p>` : '';
    set('fin', `<div class="al"><span class="sub">工数の合計</span><br><b class="num">${f1(whole0)}<small>人月</small></b>${go ? `<p class="num">残り ${f1(rest0)}人月　進捗 ${whole(all)}%</p>` : ''}${split}</div>
<div class="cap"><span class="sub">メンバーの人月</span><br><b class="num">${r.cap > 0 ? f1(r.avail) : '—'}<small>人月</small></b><p class="${wrong ? 'ng' : 'num'}">${wrong ? '終了日が開始日より前' : begun ? `今日から（全体 ${f1(r.cap)}）` : k.cap > 0 ? '直接入力' : `${short(k.ppl)}人${r.len > 0 ? ` × ${f1(r.len)}か月` : ''}`}</p></div>
<div class="${r.cap > 0 && odds < 50 ? 'over' : ''}"><span class="sub">期間内に終わる期待値</span><br><b class="num">${r.cap > 0 ? odds : '—'}<small>%</small></b></div>${need(r.rest[0], 'P50')}${need(r.rest[1], 'P80')}`);
    set('tl', ruler(r, span, fin)); {
      const on = !!out.tl?.querySelector('.bx');
      if (out.tl) out.tl.classList.toggle('tl', !on);
      if ($('pq')) { $('pq').hidden = !on; rows('#pq button').forEach((b, i) => b.setAttribute('aria-pressed', pp === i)); }
    }
    // 画面数をステータスごとに数える
    const by = STAGE.map(() => 0); d.s.forEach(q => { by[tone(q[4])] += q[2]; });
    set('sn', short(add(by)) + '画面'); set('sb', by.map((n, t) => n > 0 ? `<i class="t${t}" style="flex:${n}" title="${STAGE[t][1]} ${short(n)}画面"></i>` : '').join(''));
    set('sl', by.map((n, t) => `<span class="t${t}${n ? '' : ' none'}">${STAGE[t][1]}<b>${short(n)}</b></span>`).join(''));
    // 帯は、進んだ分を灰色、残りを MU・0DAY・UPDATE の色で割合どおりに塗る
    const mix = (all3, left3, size) => { const t = both(all3) || 1, seg = (v, c, n) => v / t > 1e-6 ? `<i class="${c}" style="width:${v / t * 100}%" title="${n} ${f1(v / M)}人月"></i>` : ''; return `<div class="ba mx" style="width:${size}%">${seg(both(all3) - both(left3), 'dn0', '完了')}${[1, 0, 2].map((t, i) => seg(left3[i], 'q' + t, TAG[t])).join('')}</div>`; };
    const join = o => [0, 1, 2].map(i => add(CAT.map(([c]) => o[c][i] || 0)));
    set('cb.o', mix(join(r.cat), join(r.leftCat), 100)); set('cv.o', of(rest0, whole0, '', f1)); set('cg.o', whole(all) + '%');
    const top = Math.max(...CAT.map(([c]) => both(r.cat[c])), 1e-9);
    for (const [c] of CAT) {
      const v = both(r.cat[c]), l = both(r.leftCat[c]);
      set('cb.' + c, mix(r.cat[c], r.leftCat[c], v / top * 100)); set('cv.' + c, of(l / M, v / M, '', f1)); set('cg.' + c, whole(pct(c)) + '%');
      set('t.' + c, of(l / M, v / M, '人月', f1));
      if (c === 'b' || c === 'r') set('x.' + c, `P80 ${f1(v / M * Math.max(1, k[c === 'b' ? 'ob' : 'or']))}人月`);
      $('ts-' + c).textContent = f1(l / M);
    }
    $('ts-o').textContent = f1(whole0);
    const cell = v => `<span class="num"><b>${f1(v)}</b><small>${f1(mo(v))}か月</small></span>`;
    const has = [0, 1, 2].map(i => add(CAT.map(([c]) => r.cat[c][i])) > 1e-9);
    set('tb', `<span>${go ? '残り' : '人月'}</span><span>P50</span><span>P80</span><span>${has[1] || has[2] ? tag(1) : '全体'}</span>${r.rest.map(cell).join('')}${has[1] ? `<span>${tag(0)}まで</span>${r.restIncl.map(cell).join('')}` : ''}${has[2] ? `<span>${tag(2)}まで</span>${r.restAll.map(cell).join('')}` : ''}${go ? `<span>当初${has[1] || has[2] ? tag(1) : ''}</span>${r.must.map(cell).join('')}` : ''}`);
    const n0 = t => short(add(d.s.map(q => q[3] === t ? q[2] : 0))) + '画面', what = d.p.filter(q => q[3]).map(q => q[0] || '名前なし').join('、');
    const after = (t, i, label) => { const L = [[label, r.leftCat.p[i]], ...d.r.map((q, n) => [q[0], r.left.r[n][i]]), ['管理', r.leftCat.m[i]]].filter(q => q[1] > 1e-9); return L.length ? `<div class="zl"><span>${tag(t)}に回す分</span><b class="num">${f1(add(L.map(q => q[1])) / M)}</b>${L.map(q => `<span>${esc(q[0] || '名前なし')}</span><span class="num">${f2(q[1] / M)}</span>`).join('')}</div>` : ''; };
    set('zl', after(0, 1, `${what}（${n0(0)}）`) + after(2, 2, `画面（${n0(2)}）`));
    // 画面
    d.c.forEach((c, j) => {
      const g = d.s.reduce((a, q, n) => q[1] === c[0] ? [a[0] + both(r.screen[n]), a[1] + q[2], a[2] + both(r.left.p[n])] : a, [0, 0, 0]);
      set('c.' + j, of(g[2] / M, g[0] / M, '人月', f1)); set('ci.' + j, `${short(g[1])}画面　1画面 ${f2(c[3])}〜${f2(c[3] * c[2])}人月`); set('cp.' + j, `${f2(c[3])}<small class="sub"> 人月（${short(c[4])}日）</small>`); set('cd.' + j, short(c[4]) + '日');
    });
    d.s.forEach((q, n) => set('s.' + n, of(both(r.left.p[n]) / M, both(r.screen[n]) / M, '', f2)));
    d.c.forEach(([id], j) => {
      d.p.forEach((q, n) => set(`p.${n}.${id}`, f2(q[2][id] / M)));
    });
    rows('[data-w]').forEach(e => { const [n, id] = e.dataset.w.split('.'); e.style.width = d.p[n][2][id] / Math.max(...d.p.map(q => q[2][id]), 1e-9) * 100 + '%'; });
    // P80は倍率で持っているので、工程の日数と一緒に動く
    rows('[data-k=p80]').forEach(e => { const c = d.c[e.dataset.p.split('.')[1]]; if (root.activeElement !== e) e.value = short(c[3] * c[2]); });
    for (const c of ['b', 'r', 'm']) d[c].forEach((_, n) => set(`${c}.${n}`, of(both(r.left[c][n]), both(r.item[c][n]), '日', f1)));
    rows('.go').forEach(e => { e.className = 'go t' + tone(+(e.dataset.v ?? e.value)); });
    // 空欄なら、人数×期間を使う
    const cap = root.querySelector('[data-p="k.cap"]'); if (cap) cap.placeholder = f1(k.ppl * r.len);
    $('k5').innerHTML = f1(r.rest[0]) + '<small>人月</small>'; $('k8').innerHTML = f1(r.rest[1]) + '<small>人月</small>'; $('k5').classList.toggle('over', over(r.rest[0])); $('k8').classList.toggle('over', over(r.rest[1])); $('kl').hidden = !go;
    $('smp').hidden = JSON.stringify(d) !== JSON.stringify(SAMPLE);
    $('undo').disabled = !undo.length; $('save').hidden = !store.shared || !store.stale(d); $('save').disabled = busy;
  }

  /* ---------- 変更と保存 ---------- */
  const say = (t, err) => { $('msg').textContent = t; $('msg').className = err ? 'badge ng' : 'sub'; $('msg').style.whiteSpace = 'normal'; };
  const dirty = () => JSON.stringify(d) !== saved;
  async function commit() {
    total(d);
    const now = JSON.stringify(d);
    if (now === last) return;
    undo.push(last); if (undo.length > 50) undo.shift();
    last = now; await touched();
  }
  async function touched() {
    if (store.shared) say(dirty() ? '未保存' : '');
    else try { await store.save(d, pics); saved = last; say('保存済み'); } catch (e) { say(e.name === 'QuotaExceededError' ? 'このブラウザに保存できる容量を超えました。画像を減らしてください' : 'このブラウザには保存できません', true); }
    paint();
  }
  const change = fn => { fn(); render(); return commit(); };
  /* カテゴリを足すときは、先頭のカテゴリの日数を写しておく */
  const addCat = t => { const id = newId(), a = d.c[0][0]; d.c.push([id, t, 1.4, 0, 0]); d.p.forEach(q => { q[2][id] = q[2][a]; }); return id; };
  const dropCat = id => { d.c = d.c.filter(r => r[0] !== id); d.p.forEach(q => { delete q[2][id]; }); };

  root.addEventListener('input', e => {
    const t = e.target, p = t.dataset?.p; if (!p) return;
    const path = p.split('.'), leaf = path.pop(), at = path.reduce((a, x) => a[x], d), v = t.value, k = t.dataset.k;
    if (k === 'text') at[leaf] = v;
    else if (k === 'date') at[leaf] = day(v) ? v : '';
    else if (k === 'go') at[leaf] = Number(v);
    else if (k === 'rel') { at[leaf] = Number(v); t.className = 'rl g' + v; }
    else if (k === 'late') at[leaf] = t.checked ? 0 : 100;
    else if (k === 'pos') { if (num(v) > 0) at[leaf] = num(v); }
    else if (k === 'cat') at[leaf] = v;
    else if (k !== 'p80') at[leaf] = num(v);
    paint();
  });
  root.addEventListener('change', e => {
    const t = e.target, k = t.dataset?.k; if (!k) return;
    if (k === 'p80') { const c = d.c[t.dataset.p.split('.')[1]]; if (c[3] > 0) c[2] = Math.max(1, round(num(t.value) / c[3], 4)); t.value = short(c[3] * c[2]); paint(); }
    if (k === 'cat' || k === 'late' || (k === 'text' && /^[cp]/.test(t.dataset.p))) render();
    commit();
  });

  /* 画像を登録する。縮めている間に行が動いても、同じ行に入れる */
  let spot = null;   // 画像を入れる行 [種類, 行]
  async function put(blob, [c, row]) {
    if (!blob?.type.startsWith('image/')) return say('画像ファイルを選んでください', true);
    say('画像を処理中…');
    try {
      const [id, data] = await shrink(blob);
      if (!d[c].includes(row)) return say('');
      pics.set(id, data); await change(() => { row[5] = id; });
    } catch { say('この画像は読み込めませんでした', true); }
  }
  const spotOf = e => { const b = edit && e.target.closest?.('.rs,.rr')?.querySelector('.pc'); return b ? [b.dataset.t, d[b.dataset.t][b.dataset.n]] : null; };
  $('pf').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f && spot) put(f, spot); });
  root.addEventListener('dragover', e => { if (edit && e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = spotOf(e) ? 'copy' : 'none'; } });
  root.addEventListener('drop', e => { if (edit && e.dataTransfer.types.includes('Files')) { e.preventDefault(); const at = spotOf(e); if (at) put(e.dataTransfer.files[0], at); } });
  // 行のどこかを選んでいるときに画像を貼り付けると、その行に入る。文字の貼り付けはそのまま
  root.addEventListener('paste', e => { const f = [...e.clipboardData.files].find(x => x.type.startsWith('image/')), at = spotOf(e); if (f && at) { e.preventDefault(); put(f, at); } });
  root.addEventListener('error', e => { if (e.target.closest?.('.pc')) e.target.closest('.pc').classList.add('lost'); }, true);
  $('pv').addEventListener('click', e => { if (e.target === $('pv')) $('pv').close(); });

  const copy = t => {
    $('tx').value = t; $('tx').focus(); $('tx').select();
    const p = navigator.clipboard?.writeText(t); if (p) p.then(() => say('コピーしました'), () => say('選択してコピー')); else say('選択してコピー');
  };
  function table() {
    const r = calcAll(d), M = d.k.dpm, L = [['分類', '項目', '条件', 'リリース', 'MU（人月）', '0DAY（人月）', 'UPDATE（人月）', '進捗', '残り（人月）']];
    const cell = s => { s = String(s).replace(/[\t\r\n]+/g, ' '); return /^[=+\-@]/.test(s) ? "'" + s : s; }, cn = Object.fromEntries(d.c.map(c => [c[0], c[1]]));
    const how = { p: q => `${cn[q[1]]}×${q[2]}`, b: q => q[2] + '日', r: q => `${q[2]}個×${q[3]}日`, m: q => q[2] + '%' }, must = { p: q => q[3], r: q => q[1] };
    for (const [c, t] of CAT) {
      (c === 'p' ? d.s : d[c]).forEach((q, n) => { const g = q[c === 'p' ? 4 : AT[c]]; L.push([t, cell(q[0]), cell(how[c](q)), TAG[must[c] ? must[c](q) : 1], ...r.item[c][n].map(v => f2(v / M)), g < 0 ? '自動' : g + '%', f2(both(r.left[c][n]) / M)]); });
      L.push([t, '小計', '', '', ...r.cat[c].map(v => f2(v / M)), '', f2(both(r.leftCat[c]) / M)]);
    }
    L.push(['メンバーの人月', d.k.from + '〜' + d.k.to, '', '', f2(r.cap), '', '', '', f2(r.avail)]);
    for (const q of r.due) if (q.date) L.push([TAG[q.t] + 'の期日', iso(q.date), '期待値 ' + q.odds + '%', '', '使える人月', f2(q.have), '', 'P80の余裕', f2(q.have - q.need[1])]);
    for (const [t, v] of [['MU', r.must], ['0DAYまで', r.incl], ['MU 残り', r.rest], ['0DAYまで 残り', r.restIncl], ['UPDATEまで 残り', r.restAll]]) L.push([t, 'P50', '', '', f2(v[0]), '', '', '', ''], [t, 'P80', '', '', f2(v[1]), '', '', '', '']);
    return L.map(q => q.join('\t')).join('\n');
  }
  const newId = () => 'c' + (Math.max(0, ...d.c.map(r => +r[0].slice(1))) + 1);
  const ACT = {
    async save() {
      busy = true; paint(); say('保存中…');
      const sent = JSON.stringify(d);
      try { const listed = await store.save(JSON.parse(sent), pics); saved = sent; say(dirty() ? '未保存' : listed ? '保存済み' : '保存済み（ページの更新履歴には載せられませんでした）'); } catch (e) { say(e.message, true); }
      busy = false; paint();
    },
    edit() { edit = !edit; if (edit && !open.size) open.add(d.c[0][0]); render(); if (!edit && store.shared && store.stale(d) && !busy) ACT.save(); },
    pick: b => { pp = +b.dataset.v; hold(paint); },
    sort(b) {   // 同じ項目をもう一度押すと逆順になる。人月は大きい順から
      const k = b.dataset.v; down = sort === k ? !down : k === 'pm'; sort = k; flat = k !== 'cat'; render(); root.querySelector(`[data-a=sort][data-v=${k}]`).focus({ preventScroll: true });
    },
    undo() { if (undo.length) { last = undo.pop(); d = JSON.parse(last); render(); touched(); } },
    io() { $('io').hidden = !$('io').hidden; },
    tab(b) { tab = b.dataset.t; show(); const t = root.querySelector('.tabs'); if (t.getBoundingClientRect().top < 0) t.scrollIntoView({ block: 'start' }); },
    step(b) {
      const i = b.parentElement.querySelector('input'), v = num(i.value === '' ? i.placeholder : i.value), half = i.dataset.k === 'days';
      i.value = Math.max(0, round(v + b.dataset.by * (half ? 0.5 : 1), 3));
      for (const t of ['input', 'change']) i.dispatchEvent(new Event(t, { bubbles: true }));
    },
    new(b) {
      const c = b.dataset.t; let at = d[c].length;
      change(() => {
        if (c === 'c') addCat('');
        else if (c === 's') { at = d.s.findLastIndex(q => q[1] === b.dataset.id) + 1 || at; d.s.splice(at, 0, ['', b.dataset.id, 1, 1, 0]); }
        else if (c === 'p') { d.p.push(['', 1, Object.fromEntries(d.c.map(q => [q[0], 0])), 0]); }
        else d[c].push(c === 'r' ? ['', 1, 1, 1, 0] : c === 'm' ? ['', 1, 1, -1] : ['', 1, 5, 0]);
      });
      root.querySelector(`[data-p="${c}.${at}.${c === 'c' ? 1 : 0}"]`).focus();
    },
    del(b) {
      const c = b.dataset.t, n = +b.dataset.n;
      if (c === 'c') {
        const id = d.c[n][0], use = d.s.filter(s => s[1] === id).length;
        if (d.c.length < 2) return say('カテゴリは1つ必要です', true);
        if (use) {
          $('cg').innerHTML = `<b>${use}件の画面の移し先</b><select id="to" aria-label="移し先のカテゴリ">${d.c.filter(r => r[0] !== id).map(r => `<option value="${r[0]}">${esc(r[1] || '名前なし')}</option>`).join('')}</select><button data-a="move" data-id="${id}">移して削除</button><button data-a="stay">やめる</button>`;
          $('cg').hidden = false; $('cg').scrollIntoView({ block: 'center' }); $('to').focus(); return;
        }
      }
      if (c === 'p' && d.p.length < 2) return say('工程は1つ必要です', true);
      change(() => {
        if (c === 'c') return dropCat(d.c[n][0]);
        d[c].splice(n, 1);
      });
    },
    move(b) { const id = b.dataset.id, to = $('to').value; change(() => { d.s.forEach(s => { if (s[1] === id) s[1] = to; }); dropCat(id); }); },
    stay() { $('cg').hidden = true; },
    rel(b) { change(() => { d.s.forEach(q => { q[3] = Number(b.dataset.v); }); }); },
    bulk() { $('bk').hidden = !$('bk').hidden; if (!$('bk').hidden) $('bt').focus(); },
    async bulkadd() {
      const L = $('bt').value.split(/\r?\n/).map(l => l.split(l.includes('\t') ? '\t' : /[,、]/).map(x => x.trim())).filter(x => x[0] && !(/^(タイトル|画面名)$/.test(x[0]) && (!x[1] || x[1] === 'カテゴリ')));
      if (!L.length) return say('追加できる行がありません', true);
      const made = [], fresh = JSON.stringify(d.s) === JSON.stringify(SAMPLE.s);
      await change(() => {
        const add = L.map(([t, cat, n]) => {
          let c = cat ? d.c.find(r => r[1] === cat) : d.c[Math.min(1, d.c.length - 1)];
          if (!c) { addCat(cat); c = d.c.at(-1); made.push(cat); }
          return [t, c[0], num((n || '').normalize('NFKC'), 1), 1, 0];
        });
        d.s = fresh ? add : d.s.concat(add);
      });
      if (made.length) say(`新カテゴリ「${made.join('、')}」の人月を確認`, true);
    },
    reset() { change(() => { d = clone(SAMPLE); }); },
    csv() { copy(table()); },
    pic(b) {
      const c = b.dataset.t, row = d[c][b.dataset.n]; spot = [c, row];
      if (!row[5]) return $('pf').click();
      $('pn').textContent = row[0] || '名前なし'; $('pi').src = pics.get(row[5]) || store.src(row[5]); $('pb').hidden = !edit; $('pv').showModal();
    },
    shut() { $('pv').close(); },
    swap() { $('pv').close(); $('pf').click(); },
    unpic() { $('pv').close(); const [c, row] = spot; if (d[c].includes(row)) change(() => { row.length = 5; }); },
    async json() {
      const ids = images(d); if (!ids.length) return copy(JSON.stringify(d));
      say('画像をまとめています…'); const all = {};
      await Promise.all(ids.map(async id => { try { all[id] = pics.get(id) || await toData(store.src(id)); } catch { /* 読めない画像は入れない */ } }));
      copy(JSON.stringify({ ...d, img: all }));
    },
    load() { try { const raw = JSON.parse($('tx').value), x = normalize(raw);
      for (const [id, v] of Object.entries(raw.img || {})) if (IMG.test(id) && /^data:image\/(webp|png|jpeg);base64,[\w+/=]+$/.test(v)) pics.set(id, v);
      for (const q of [...x.s, ...x.r]) if (q[5] && !pics.has(q[5]) && !store.has(q[5])) q.length = 5;   // 中身のない画像は外す
      change(() => { d = x; }); $('tx').value = ''; } catch { say('バックアップを貼り付けてください', true); } }
  };
  root.addEventListener('toggle', e => { const id = e.target.dataset?.c; if (id) open[e.target.open ? 'add' : 'delete'](id); }, true);
  root.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) ACT[b.dataset.a](b); });
  // Confluence のショートカット（e で編集など）が入力中に反応しないようにする
  for (const t of ['keydown', 'keypress', 'keyup']) root.addEventListener(t, e => e.stopPropagation());
  if (store.shared) addEventListener('beforeunload', e => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });

  function adopt(x) { d = normalize(x); last = saved = JSON.stringify(d); undo = []; render(); }
  host.uiEstimate = { get: () => clone(d), set: adopt };
  render();
  host.inert = true;
  store.load().then(x => { if (x) adopt(renew(x)); else paint(); }).catch(e => {
    // 読めないまま上書きしないよう、保存は止める
    say(e.message, true); busy = true; paint();
  }).finally(() => { host.inert = false; });
}

const boot = () => document.querySelectorAll('#ui-basic,[data-ui-basic]').forEach(mount);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
boot();
})();
