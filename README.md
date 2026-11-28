# SHINJIDAI 会社紹介（Web 資料）

株式会社SHINJIDAI の会社紹介資料です。ブラウザで 1 枚ずつめくれるスライドで、図解がページを開くたびに動きます。

- 公開ページ: https://tmksh.github.io/shinjidai-deck/
- 操作: ← → / スペースでページ送り、G で一覧、F で全画面、P で PDF をダウンロード。スマホは縦にスクロールして読めます。
- ページの直し方・足し方: [AUTHORING.md](AUTHORING.md)

```bash
python3 tools/check.py check          # はみ出し・文字の大きさなどを確かめる
python3 tools/check.py release        # docs/（公開する中身）・PDF・共有用の画像をつくる
```

GitHub Pages は `main` ブランチの `docs/` を公開しています。
