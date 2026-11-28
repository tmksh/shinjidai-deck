# SHINJIDAI 会社紹介（Web 資料）

株式会社SHINJIDAI の会社紹介資料です。ブラウザで 1 枚ずつめくれるスライドで、図解がページを開くたびに動きます。

- 公開ページ: https://tmksh.github.io/shinjidai-deck/
- 操作: ← → / スペースでページ送り、G で一覧、F で全画面、P で PDF をダウンロード。スマホは縦にスクロールして読めます。
- 商談で使うとき: URL に `?to=株式会社〇〇` を付けると、表紙に「株式会社〇〇 御中」が入ります。日付はその月が入り、`&date=2026年12月3日` で差し替えられます。この形で開いて P を押すと、宛名入りの表紙で印刷（PDF に保存）できます。
- ページの直し方・足し方: [AUTHORING.md](AUTHORING.md)

```bash
python3 tools/check.py check          # はみ出し・文字の大きさなどを確かめる
python3 tools/check.py release        # docs/（公開する中身）・PDF・共有用の画像をつくる
```

GitHub Pages は `main` ブランチの `docs/` を公開しています。
