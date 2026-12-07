#!/usr/bin/env python3
"""headless Chrome でページを確かめる（Python 3 の標準ライブラリと Chrome だけで動く）。

  python3 tools/check.py check [--only a,b]
      はみ出し・重なり・24px 未満の文字・本文の下端（920px まで）・見出しの行数を調べる。NG があれば終了コード 1。
  python3 tools/check.py shot --out-dir DIR [--only a,b] [--at 900]
      1 ページずつ 1920×1080 の PNG にする。--at を付けないと動き終わった姿（?static）、
      付けるとページを開いてから約 --at ミリ秒後の姿（動きの途中を見るとき。複数なら 300,900,2500）。
  python3 tools/check.py pdf [--out FILE.pdf]
      1 ページ 1920×1080 の PDF にする。

毎回 一時フォルダに build するので、何人かが同時に動かしても docs/ はこわれない。
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build  # noqa: E402

CHROME_CANDIDATES = [
    os.environ.get('CHROME_PATH', ''),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
]


def find_chrome():
    for c in CHROME_CANDIDATES:
        if c and os.path.exists(c):
            return c
    sys.exit('Chrome が見つかりません（CHROME_PATH で指定できます）')


def run_chrome(args, budget=8000, timeout=90, scale=1):
    prof = tempfile.mkdtemp(prefix='deck-chrome-')
    cmd = [find_chrome(), '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
           '--no-default-browser-check', f'--force-device-scale-factor={scale}', f'--user-data-dir={prof}',
           f'--virtual-time-budget={budget}'] + args
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    finally:
        shutil.rmtree(prof, ignore_errors=True)


def temp_build(only, deck=None):
    d = tempfile.mkdtemp(prefix='deck-build-')
    path, n = build.build(d, only, build.deck_path(deck))
    return d, path, n


def ids_in(path):
    with open(path, encoding='utf-8') as f:
        return re.findall(r'<section\b[^>]*\bid="([^"]+)"', f.read())


def cmd_check(a):
    d, path, n = temp_build(a.only, a.deck)
    r = run_chrome(['--window-size=1920,1080', '--dump-dom', f'file://{path}?check'], budget=9000)
    m = re.search(r'data-report="([^"]*)"', r.stdout)
    if not m:
        sys.exit('調べた結果を読めませんでした: ' + (r.stderr.strip()[-400:] or 'Chrome の出力なし'))
    import html as h
    rep = json.loads(h.unescape(m.group(1)))
    bad = 0
    for p in rep:
        mark = 'NG' if p['issues'] else ('△ ' if p['notes'] else 'OK')
        mate = '' if p['id'] == 'cover' else ('  SHINJIDAIくんあり' if p.get('colBottom', 0) <= 840 else '')
        print(f"{mark:3} {p['id']:<16} 下端 {p['maxBottom']}px{mate}")
        for i in p['issues']:
            print('      ✗ ' + i)
        for i in p['notes']:
            print('      △ ' + i)
        bad += bool(p['issues'])
    shutil.rmtree(d, ignore_errors=True)
    print(f'\n{len(rep)} 枚中 NG {bad} 枚')
    sys.exit(1 if bad else 0)


def cmd_shot(a):
    d, path, n = temp_build(a.only, a.deck)
    os.makedirs(a.out_dir, exist_ok=True)
    ats = [int(x) for x in a.at.split(',')] if a.at else [None]
    for sid in ids_in(path):
        for at in ats:
            if at is None:
                png = os.path.join(a.out_dir, f'{sid}.png')
                url = f'file://{path}?static&shot#{sid}'
                budget = 6000
            else:
                png = os.path.join(a.out_dir, f'{sid}@{at}.png')
                url = f'file://{path}?shot&t={at}#{sid}'
                budget = 7000
            run_chrome(['--window-size=1920,1080', f'--screenshot={png}', url], budget=budget)
            print(png if os.path.exists(png) else f'失敗: {sid}')
    shutil.rmtree(d, ignore_errors=True)


def cmd_pdf(a):
    d, path, n = temp_build(a.only, a.deck)
    out = os.path.abspath(a.out or os.path.join(build.ROOT, json.loads(build.read(build.deck_path(a.deck))).get('pdf') or f'SHINJIDAI_{a.deck}.pdf'))
    r = run_chrome(['--no-pdf-header-footer', f'--print-to-pdf={out}', f'file://{path}?static'], budget=10000, timeout=180)
    shutil.rmtree(d, ignore_errors=True)
    if not os.path.exists(out):
        sys.exit('PDF を書き出せませんでした: ' + r.stderr.strip()[-300:])
    print(f'pdf: {out}（{n} 枚）')


def cmd_release(a):
    """公開の前に: 資料ごとに docs/（ほかの資料は docs/<名前>/）をつくり、PDF（ダウンロード用）と共有用の画像（og.png）を書き出して、もう一度つくる。"""
    if a.deck != 'all':
        build.deck_path(a.deck)  # 知らない名前なら、ここで止める
    for name, dfile, sub in build.deck_files():
        if a.deck in ('all', name):
            release_one(dfile, os.path.join(build.ROOT, 'docs', sub) if sub else os.path.join(build.ROOT, 'docs'))


def release_one(dfile, out):
    print(f'── {os.path.relpath(dfile, build.ROOT)}')
    deck = json.loads(build.read(dfile))
    sdir = os.path.join(out, 'shots')
    shutil.rmtree(sdir, ignore_errors=True)  # 古いページの画像を残さない
    path, n = build.build(out, None, dfile)
    pdf = deck.get('pdf')
    if pdf:
        dst = os.path.join(out, pdf)
        r = run_chrome(['--no-pdf-header-footer', f'--print-to-pdf={dst}', f'file://{path}?static'], budget=12000, timeout=240)
        print(f'pdf: {dst}' if os.path.exists(dst) else 'PDF を書き出せませんでした: ' + r.stderr.strip()[-300:])
    og = os.path.join(out, 'og.png')
    run_chrome(['--window-size=1200,675', f'--screenshot={og}', f'file://{path}?static&shot#cover'], budget=6000)
    print(f'og: {og}' if os.path.exists(og) else 'og.png を書き出せませんでした')
    # 縦長のスマホで並べる各ページの画像（動きのない、出きった姿）。
    # タップして画面いっぱいに大きくしても文字がにじまないよう、2000×1125 で書き出す（1600×900 の窓を 1.25 倍）
    os.makedirs(sdir, exist_ok=True)
    for i, sid in enumerate(ids_in(path)):
        img = os.path.join(sdir, f'{i + 1:02d}.webp')
        run_chrome(['--window-size=1600,900', f'--screenshot={img}', f'file://{path}?static&shot#{sid}'], budget=6000, scale=1.25)
        if not os.path.exists(img):
            print(f'ページの画像を書き出せませんでした: {sid}')
    print(f'shots: {sdir}（{len(os.listdir(sdir))} 枚）')
    path, n = build.build(out, None, dfile)
    print(f'built: {path}（{n} 枚）')


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    c = sub.add_parser('check'); c.add_argument('--only', default='')
    s = sub.add_parser('shot'); s.add_argument('--out-dir', required=True); s.add_argument('--only', default=''); s.add_argument('--at', default='')
    p = sub.add_parser('pdf'); p.add_argument('--out', default=None, help='省くと、資料の deck.json の pdf の名前で書き出す'); p.add_argument('--only', default='')
    r = sub.add_parser('release'); r.add_argument('--deck', default='all')
    for x in (c, s, p):
        x.add_argument('--deck', default='main', help='資料の名前（src/decks/<名前>.json。省くと src/deck.json）')
    a = ap.parse_args()
    if a.cmd == 'release':
        return cmd_release(a)
    a.only = [x.strip() for x in a.only.split(',') if x.strip()] or None
    {'check': cmd_check, 'shot': cmd_shot, 'pdf': cmd_pdf}[a.cmd](a)


if __name__ == '__main__':
    main()
