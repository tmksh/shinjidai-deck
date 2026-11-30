# SHINJIDAI 会社紹介（Web 資料）

株式会社SHINJIDAI の会社紹介資料です。ブラウザで 1 枚ずつめくれるスライドで、図解がページを開くたびに動きます。

- 公開ページ: https://tmksh.github.io/shinjidai-deck/
- 操作: ← → / スペースでページ送り、G で一覧、F で全画面、P で PDF をダウンロード。スマホは縦にスクロールして読めます（縦向きのスマホでは、動くページの代わりに release で書き出した各ページの画像を並べます。iPhone でページが落ちないように）。
- 商談で使うとき: 表紙の日付はその月が入ります。URL に `?date=2026年12月3日` を付けると差し替えられ、その形で開いて P を押すと、その日付の表紙で印刷（PDF に保存）できます。
- ページの直し方・足し方: [AUTHORING.md](AUTHORING.md)

## 資料のパターン

同じページを組み合わせて、場面ごとの資料を書き出しています。

| 資料 | 公開ページ | 使う場面 |
|---|---|---|
| 会社紹介（詳しい版） | https://tmksh.github.io/shinjidai-deck/ | 商談でひととおりご説明するとき |
| 会社紹介（概要版・10 ページ） | https://tmksh.github.io/shinjidai-deck/intro/ | 顔合わせ・交流会で、どんな会社かを一目で伝えるとき |
| 運送・産廃業のみなさまへ | https://tmksh.github.io/shinjidai-deck/logistics/ | 運送・産廃の会社さまへのアウトバウンド営業 |
| 開発事例集 | https://tmksh.github.io/shinjidai-deck/cases/ | 似た案件の経験を聞かれたとき |
| AI活用事例集 | https://tmksh.github.io/shinjidai-deck/ai/ | AI の使い方を聞かれたとき。HP からもダウンロードできる |

```bash
python3 tools/check.py check          # はみ出し・文字の大きさなどを確かめる
python3 tools/check.py check --deck intro   # ほかの資料（src/decks/<名前>.json）を確かめる
python3 tools/check.py release        # すべての資料の docs/（公開する中身）・PDF・共有用の画像をつくる
```

GitHub Pages は `main` ブランチの `docs/` を公開しています。
