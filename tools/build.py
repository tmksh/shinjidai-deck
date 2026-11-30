#!/usr/bin/env python3
"""SHINJIDAI の Web 資料をつくる（Python 3 の標準ライブラリだけで動く）。

  python3 tools/build.py                 src/ から docs/ をつくる（GitHub Pages で公開する形）
  python3 tools/build.py --out DIR       DIR につくる（確かめるときの一時フォルダなど）
  python3 tools/build.py --only a,b      そのページだけを入れる（表紙なども省ける。確認用）
  python3 tools/build.py --deck intro    src/decks/intro.json の資料を docs/intro/ につくる（--deck all で全部）

src/deck.json の slides の順にページを並べる。各ページ src/slides/<名前>.html は
<section id="…" data-ch="03" data-topic="…"> で始まり、見出しと本文だけを書く。
方眼・左の帯・段の線・小見出し・SHINJIDAIくん・ロゴ・章のナビは、ここで自動で入る。
"""
import argparse
import hashlib
import html
import json
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
TOOLS = os.path.join(ROOT, 'tools')

SECTION_RE = re.compile(r'<section\b([^>]*)>(.*)</section>\s*$', re.S)
ICON_RE = re.compile(r'<x-icon\b([^>]*)>\s*</x-icon>', re.S)


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def write(p, s):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        f.write(s)


def partial(name, sid=None):
    s = read(os.path.join(SRC, 'partials', name + '.svg')).strip()
    return s.replace('{{ID}}', sid) if sid else s


def attr(attrs, name):
    m = re.search(r'\b' + name + r'="([^"]*)"', attrs)
    return m.group(1) if m else None


def draw_icons(body, icons):
    def rep(m):
        n = attr(m.group(1), 'name')
        inner = icons.get(n) if n else None
        if inner is None:
            return m.group(0)
        return f'<x-icon{m.group(1)}><svg viewBox="0 0 24 24" aria-hidden="true">{inner}</svg></x-icon>'
    return ICON_RE.sub(rep, body)


def deck_files():
    """資料の一覧: (名前, deck.json の場所, docs の下の出し先)。名前 main は src/deck.json（docs/ 直下）"""
    out = [('main', os.path.join(SRC, 'deck.json'), '')]
    ddir = os.path.join(SRC, 'decks')
    if os.path.isdir(ddir):
        for f in sorted(os.listdir(ddir)):
            if f.endswith('.json'):
                out.append((f[:-5], os.path.join(ddir, f), f[:-5]))
    return out


def deck_path(name):
    for n, p, _ in deck_files():
        if n == (name or 'main'):
            return p
    sys.exit(f'資料 {name} がありません（src/decks/{name}.json）')


def nav_html(chapters, current):
    parts = []
    for num, name in chapters.items():
        label = f'{num} {html.escape(name)}'
        parts.append(f'<span class="nav-on">{label}</span>' if num == current else label)
    return '<p class="nav">' + ' ／ '.join(parts) + '</p>'


def build_slide(stem, deck, icons):
    src = read(os.path.join(SRC, 'slides', stem + '.html')).strip()
    m = SECTION_RE.match(src)
    if not m:
        sys.exit(f'{stem}.html: <section …> … </section> の形になっていません')
    attrs, inner = m.group(1), m.group(2)
    sid = attr(attrs, 'id')
    if not sid:
        sys.exit(f'{stem}.html: section に id がありません')
    cls = attr(attrs, 'class') or ''
    is_cover = 'cover' in cls.split()
    new_cls = ('slide ' + cls).strip()
    if 'class="' in attrs:
        attrs = re.sub(r'\bclass="[^"]*"', f'class="{new_cls}"', attrs)
    else:
        attrs += f' class="{new_cls}"'
    if is_cover:
        # 資料ごとの表紙の文言（deck.json の cover: kind・title・catch）
        for key, cls_name in (('kind', 'cover-kind'), ('title', 'cover-title'), ('catch', 'cover-catch')):
            if deck.get('cover', {}).get(key):
                inner = re.sub(r'(<(p|h1) class="' + cls_name + r'[^"]*"[^>]*>).*?(</\2>)', lambda m: m.group(1) + deck['cover'][key] + m.group(3), inner, count=1, flags=re.S)
        body = f'<section{attrs}>\n{inner.strip()}\n</section>'
    else:
        ch = deck.get('ch_map', {}).get(attr(attrs, 'data-ch'), attr(attrs, 'data-ch'))
        topic = attr(attrs, 'data-topic') or ''
        chapters = deck['chapters']
        if ch not in chapters:
            sys.exit(f'{stem}.html: data-ch="{ch}" が deck.json の chapters にありません')
        eyebrow = f'<p class="eyebrow">{ch} {html.escape(chapters[ch])}<span class="eb-sep">　｜　</span>{topic}</p>'
        head = '\n'.join([partial('grid'), partial('band', sid), partial('joint'), eyebrow])
        tail = '\n'.join([partial('mate'), '<img class="logo" src="assets/logo-blue.svg" alt="SHINJIDAI">', nav_html(chapters, ch)])
        body = f'<section{attrs}>\n{head}\n{inner.strip()}\n{tail}\n</section>'
    return draw_icons(body, icons)


def build(out, only=None, deck_file=None):
    deck = json.loads(read(deck_file or os.path.join(SRC, 'deck.json')))
    icons = json.loads(read(os.path.join(TOOLS, 'icons.json')))
    stems = deck['slides']
    if only:
        want = set(only)
        stems = [s for s in stems if s in want or s.split('-', 1)[-1] in want]
    slides = [build_slide(s, deck, icons) for s in stems]

    css_parts = [read(os.path.join(SRC, 'engine.css')), read(os.path.join(SRC, 'base.css'))]
    for s in stems:
        p = os.path.join(SRC, 'css', s + '.css')
        if os.path.exists(p):
            css_parts.append(f'/* ── {s} ── */\n' + read(p))
    os.makedirs(out, exist_ok=True)
    adir = os.path.join(out, 'assets')
    if os.path.isdir(adir):
        shutil.rmtree(adir)
    shutil.copytree(os.path.join(SRC, 'assets'), adir)
    write(os.path.join(adir, 'deck.css'), '\n\n'.join(css_parts))
    shutil.copy(os.path.join(SRC, 'engine.js'), os.path.join(adir, 'deck.js'))

    title = html.escape(deck['title'])
    desc = html.escape(deck.get('description', ''))
    page = read(os.path.join(SRC, 'index.template.html'))
    pdf = deck.get('pdf', '')
    pdf_ok = bool(pdf) and os.path.exists(os.path.join(out, pdf))  # release が docs/ に書き出した PDF があるときだけ、ボタンをダウンロードにする
    og = deck.get('og_image', '')
    og_tag = f'<meta property="og:image" content="{html.escape(og)}">\n<meta name="twitter:card" content="summary_large_image">' if og else ''
    # 更新のたびに CSS・JS の URL を変え、ブラウザに残った古いものを読まないようにする
    ver = lambda f: hashlib.sha1(open(os.path.join(adir, f), 'rb').read()).hexdigest()[:8]
    page = page.replace('href="assets/deck.css"', f'href="assets/deck.css?v={ver("deck.css")}"').replace('src="assets/deck.js"', f'src="assets/deck.js?v={ver("deck.js")}"')
    # release が書き出した各ページの画像（縦長のスマホで並べる）。枚数が合うときだけ使う
    sdir = os.path.join(out, 'shots')
    shots = [os.path.join(sdir, f'{i + 1:02d}.webp') for i in range(len(slides))]
    if all(os.path.exists(p) for p in shots):
        lst = [f'shots/{os.path.basename(p)}?v={hashlib.sha1(open(p, "rb").read()).hexdigest()[:8]}' for p in shots]
        page = page.replace('<div class="stage" id="stage">', f'<div class="stage" id="stage" data-shots="{html.escape(json.dumps(lst))}">')
    page = (page.replace('{{TITLE}}', title).replace('{{DESCRIPTION}}', desc)
            .replace('{{PDF}}', html.escape(pdf) if pdf_ok else '').replace('{{PDF_NAME}}', html.escape(deck.get('pdf_name', 'SHINJIDAI_会社紹介.pdf'))).replace('{{OG_IMAGE}}', og_tag)
            .replace('{{SLIDES}}', '\n\n'.join(slides)).replace('{{COUNT}}', str(len(slides))))
    write(os.path.join(out, 'index.html'), page)
    write(os.path.join(out, '.nojekyll'), '')
    return os.path.join(out, 'index.html'), len(slides)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(ROOT, 'docs'))
    ap.add_argument('--only', default='')
    ap.add_argument('--deck', default='main')
    a = ap.parse_args()
    only = [x.strip() for x in a.only.split(',') if x.strip()] or None
    targets = deck_files() if a.deck == 'all' else [x for x in deck_files() if x[0] == a.deck] or [(a.deck, deck_path(a.deck), a.deck)]
    for name, p, sub in targets:
        out = os.path.join(a.out, sub) if a.deck == 'all' or name != 'main' else a.out
        path, n = build(out, only, p)
        print(f'built: {path}（{n} 枚）')


if __name__ == '__main__':
    main()
