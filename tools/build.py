#!/usr/bin/env python3
"""SHINJIDAI の Web 資料をつくる（Python 3 の標準ライブラリだけで動く）。

  python3 tools/build.py                 src/ から docs/ をつくる（GitHub Pages で公開する形）
  python3 tools/build.py --out DIR       DIR につくる（確かめるときの一時フォルダなど）
  python3 tools/build.py --only a,b      そのページだけを入れる（表紙なども省ける。確認用）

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
        body = f'<section{attrs}>\n{inner.strip()}\n</section>'
    else:
        ch = attr(attrs, 'data-ch')
        topic = attr(attrs, 'data-topic') or ''
        chapters = deck['chapters']
        if ch not in chapters:
            sys.exit(f'{stem}.html: data-ch="{ch}" が deck.json の chapters にありません')
        eyebrow = f'<p class="eyebrow">{ch} {html.escape(chapters[ch])}<span class="eb-sep">　｜　</span>{topic}</p>'
        head = '\n'.join([partial('grid'), partial('band', sid), partial('joint'), eyebrow])
        tail = '\n'.join([partial('mate'), '<img class="logo" src="assets/logo-blue.svg" alt="SHINJIDAI">', nav_html(chapters, ch)])
        body = f'<section{attrs}>\n{head}\n{inner.strip()}\n{tail}\n</section>'
    return draw_icons(body, icons)


def build(out, only=None):
    deck = json.loads(read(os.path.join(SRC, 'deck.json')))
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
            .replace('{{PDF}}', html.escape(pdf) if pdf_ok else '').replace('{{OG_IMAGE}}', og_tag)
            .replace('{{SLIDES}}', '\n\n'.join(slides)).replace('{{COUNT}}', str(len(slides))))
    write(os.path.join(out, 'index.html'), page)
    write(os.path.join(out, '.nojekyll'), '')
    return os.path.join(out, 'index.html'), len(slides)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(ROOT, 'docs'))
    ap.add_argument('--only', default='')
    a = ap.parse_args()
    only = [x.strip() for x in a.only.split(',') if x.strip()] or None
    path, n = build(a.out, only)
    print(f'built: {path}（{n} 枚）')


if __name__ == '__main__':
    main()
