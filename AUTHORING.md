# ページのつくり方（SHINJIDAI Web 資料）

見た目と文章の決まりは、FDE 資料（`shinjidai-hp/.claude/skills/shinjidai-deck/`）と同じ。この資料はそれを Web で動かしたもの。

## フォルダ

| 場所 | 中身 |
|---|---|
| `src/deck.json` | 詳しい版の資料の題・章（ナビに出る）・ページの順番（docs/ 直下に出る） |
| `src/decks/<名前>.json` | ほかの資料（概要版・運送産廃向けの 2 つ・事例集・AI活用事例集・AI活用の例）。同じページを並べ替えて使う。docs/<名前>/ に出る。`cover` で表紙の文言（kind・title・catch）を、`ch_map` でページの章の番号をその資料の章に読み替える |
| `src/slides/NN-name.html` | 1 ページ = 1 ファイル。`<section id="…" data-ch="03" data-topic="…">` 〜 `</section>` |
| `src/css/NN-name.css` | そのページだけのスタイル。**必ず `#id` から書き始める**（ほかのページに効かないように） |
| `src/base.css` | FDE 資料と同じ部品（札・流れ図・比べる表・ステップ・まとめ帯など）。直さない |
| `src/engine.css` `src/engine.js` | 表示・ページ送り・アニメーションの部品。直すときは全ページに効く |
| `src/assets/` | ロゴ・画像（`assets/img/…` で参照） |
| `tools/build.py` | `docs/` をつくる（GitHub Pages が公開するのは `docs/`） |
| `tools/check.py` | headless Chrome で確かめる |

## ページの骨格

```html
<section id="speed" data-ch="03" data-topic="従来の開発との違い">
<h2 class="title a-rise" style="--at:120">デザインと開発を<span class="hl">同時に進め</span>、早く形にします</h2>
<p class="lead a-rise" style="--at:220">…（なくてもよい。59 字 × 2 行まで）</p>
…本文…
<div class="bar a-rise" style="--at:1800"><p class="bar-point">POINT</p><p class="bar-text">…<span class="bar-hl"><u>…</u></span>…</p></div>
</section>
```

- 方眼・左の帯・段の線・**小見出し（章｜話題）**・右下の SHINJIDAIくん・右上のロゴ・下の章のナビは build が入れる。書かない。
  - 右下の SHINJIDAIくんは、くんの上に余白があるページ（くんの列で本文が 840px より上で終わるページ）だけに出る。本文が下まで来るページでは自動で消える。`check` で「SHINJIDAIくんあり」と出るページが、出ているページ。
- 小見出しは `data-ch`（章の番号。deck.json の chapters）と `data-topic`（話題。16 字まで）から作られる。
- 本文は横 128〜1792px（幅 1664px）、**下端 920px まで**。760px より上で終わると下が空いて見える。
- 文字は **24px 以上**。見出しは 60px・1 行・**23 字まで**・青い強調 `.hl` は 1 か所。
- 部品は `base.css` のクラスをそのまま使える（`.card` `.pair` `.grid4` `.grid3` `.dg` `.node` `.cmp` `.steps` `.roles` `.stats` `.profile` `.bar` など。HTML の例は `shinjidai-hp/.claude/skills/shinjidai-deck/references/components.md`）。
- アイコン: `<x-icon name="Chart" class="…"></x-icon>`（大きさは CSS で）。使える名前は `tools/icons.json` のキー。矢印: `<x-shape kind="arrow-right" class="arw"></x-shape>`。
- 位置を決めて置く本文（`position:absolute`）には `pin` クラスを付けると、check が下端に数える。

## 色・文字（FDE 資料と同じ）

青 `#164EEC`（ブランド・守り・主役）／紺 `#141B3A`（文字）／本文グレー `#444B60`／補助グレー `#7A8095`／薄グレー `#B4B9C8`／札の地 `#FFFFFF`／札の線 `#D5DEF5`（2px・角 10px・影なし）／薄い青の地 `#EEF3FE`／ノードの線 `#AFC3F9`／点線 `#C9D4F2`／薄い青 `#E4EBFD`／比べる側 `#EDEFF5`／橙 `#C4501A`（攻め・最上段の一点だけ）／橙の薄い地 `#FBEEE6`／黄 `#FFCF5C`（きらめきだけ）。
書体は Noto Sans JP、英字の札（POINT・STEP 01・数字）だけ Inter。大きさは 60（見出し）・44（実績の数字）・32（札の題）・30（ステップの題・まとめ帯）・28（リード）・26（箇条書き）・24（最小）。

## アニメーション

ページを開くたびに頭から動く。**要素のふだんの CSS は「動き終わった姿」**にし、動きは `.slide.is-active`（＝`#id.is-active`）の中だけで付ける。印刷・一覧・`?static` では動きが止まり、ふだんの姿が出る。

部品（engine.css）:

| クラス | 動き |
|---|---|
| `a-rise` `a-fade` `a-pop` `a-left` `a-right` `a-down` `a-blur` | 入ってくる（下から・ふわっと・ぽんと・左から…） |
| `a-grow-x` `a-grow-y` | 棒が伸びる（左から・下から） |
| `a-draw` | SVG の線を引く（`pathLength="1"` を付けた path に） |
| `a-dash` | 点線が流れ続ける（`stroke-dasharray` のある線に。`--dash:-24` で向きと速さ） |
| `a-travel` | 線の上を点が進み続ける（`offset-path: path('M…')`。点は**親の左上 (0,0) に置く**） |
| `a-pulse` | 主役の丸の後ろの波紋 |
| `a-float` `a-twinkle` `a-wave` | ふわふわ・きらめき・手を振る |
| `a-count` | 数字が数え上がる（`<span class="a-count" data-to="400" data-at="700">400</span>`） |

- 始まる時刻: `style="--at:600"`（ms）と `--d`（順番。1 つ 110ms）。長さは `--dur:.9s`。
- 順番の目安: 見出し 120 → リード 220 → 本文 300〜1500 → 図の動き 600〜2500 → まとめ帯 1600〜2200。**3 秒以内に全部出そろう**ようにする。
- 自分で keyframes を書くときは、名前を `id-` で始める（例 `@keyframes speed-bar`）。
- 動いているときだけ意味のある物（流れる点・波紋）には `motion-only` を付ける（止めたときに消える）。
- ずっと続く動きは、図の意味を伝えるもの（流れ・進捗・通知）に絞り、控えめにする。一時停止ボタンは置かない。見れば分かる図に文字のラベルを足さない。
- 物の動きは物理的に自然に（壁や閉じた扉をすり抜けない、前後関係を崩さない）。

## 確かめる

```bash
python3 tools/check.py check --only speed            # NG（はみ出し・24px 未満・下端・見出し 2 行・ロゴと重なる）を直す。△ も見直す
python3 tools/check.py shot --only speed --out-dir /tmp/s              # 動き終わった姿の PNG
python3 tools/check.py shot --only speed --out-dir /tmp/s --at 400,1200,2400   # 開いてから n ms 後の姿
python3 tools/build.py                               # docs/ をつくる（公開用）
```

ブラウザで見るときは `docs/index.html` を開く。← → / スペースでページ送り、G で一覧、F で全画面、P で PDF。
