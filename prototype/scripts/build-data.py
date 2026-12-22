#!/usr/bin/env python3
"""Готовит данные и лёгкие медиа для прототипа.

python3 prototype/scripts/build-data.py projects.json
projects.json — массив projects из content/projects, сохранённый как JSON.
Нужны Pillow и ffmpeg. Результат: prototype/data.js и prototype/media/.
"""
import json, pathlib, subprocess, sys
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'prototype'
SRC = ROOT / 'public'
real = {p['slug']: p for p in json.load(open(sys.argv[1]))}
(OUT / 'media').mkdir(exist_ok=True)


def name(src):
    return src.replace('/media/', '').replace('/', '-').rsplit('.', 1)[0]


def image(src, size=1400):
    dst = OUT / 'media' / (name(src) + '.jpg')
    im = Image.open(SRC / src.lstrip('/')).convert('RGBA')
    bg = Image.new('RGBA', im.size, 'white'); bg.alpha_composite(im); im = bg.convert('RGB')
    im.thumbnail((size, size), Image.LANCZOS)
    if not dst.exists():
        im.save(dst, quality=80, progressive=True, optimize=True)
    return im, 'media/' + dst.name


def video(src, width=960):
    dst = OUT / 'media' / (name(src) + ('' if width == 960 else '-cover') + '.mp4')
    if not dst.exists():
        subprocess.run(['ffmpeg', '-v', 'error', '-i', str(SRC / src.lstrip('/')), '-an', '-vf', f"scale='min({width},iw)':-2,fps=30",
                        '-c:v', 'libx264', '-crf', '28', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(dst)], check=True)
    return 'media/' + dst.name


def media(m):
    src = m['src']
    ar = m.get('aspect') or m['width'] / m['height']
    if src.endswith('.mp4'):
        return {'v': video(src), 'src': image(src[:-3] + 'jpg')[1], 'ar': round(ar, 3)}
    return {'src': image(src)[1], 'ar': round(ar, 3)}


def blocks(bs):
    out = []
    for b in bs:
        t = b['type']
        if t == 'media':
            out.append({'t': 'media', 'cols': b.get('cols', 1), 'items': [media(m) for m in b['items']]})
        elif t in ('h3', 'h4', 'label'):
            out.append({'t': 'h3', 'text': b['text']})
        elif t == 'list':
            out.append({'t': 'list', 'items': b['items']})
        elif t != 'divider':
            out.append({'t': t, 'text': b['text']})
    return out


def section(slug, title):
    """Кусок кейса от заголовка title до следующего заголовка того же рода, без самого заголовка."""
    bs = real[slug]['blocks']
    i = next(k for k, b in enumerate(bs) if b.get('text') == title)
    kind = bs[i]['type']
    j = next((k for k in range(i + 1, len(bs)) if bs[k]['type'] == kind), len(bs))
    return blocks(bs[i + 1:j])


def full(slug):
    return {'title': real[slug]['card']['title'], 'role': real[slug]['card']['role'],
            'meta': [[m['label'], ' '.join(m['value'])] for m in real[slug].get('meta', [])], 'blocks': blocks(real[slug]['blocks'])}


STUB = [{'t': 'p', 'text': 'The story for this project is still to be written.'}]
# slug, обложка, пропорции плитки, доля ширины колонки, прижать к краю (-1 лево, 1 право), содержимое, видео обложки
P = [
    ('musescore', '/media/covers/musescore.png', 1.28, 1, 0, full('musescore'), None),
    ('raiffeisen', '/media/covers/raiffeisen.png', 1.05, .82, -1, full('raiffeisen-short'), None),
    ('muse-group', '/media/covers/musegroup.png', .82, .84, 1, full('musegroup'), None),
    ('ori-scan', '/media/collabs/06.png', .84, .92, 0, {'title': 'Ori Scan 2.0', 'role': 'Interaction Design', 'blocks': section('collabs', 'Ori Scan 2.0')}, None),
    ('sleepiest', '/media/covers/sleepiest.png', 1.5, 1, 0, {'title': 'Sleepiest App', 'role': 'Product Designer', 'blocks': STUB}, None),
    ('like', '/media/musegroup/12.jpg', 1, .7, -1, {'title': 'Like interaction', 'role': 'Motion Design', 'blocks': section('musegroup', 'Animation language')[1:2] + [{'t': 'media', 'cols': 1, 'items': [media({'src': '/media/musescore/09.mp4', 'width': 1600, 'height': 1200})]}]}, '/media/musegroup/12.mp4'),
    ('avalytics', '/media/collabs/12.png', .86, .86, 1, {'title': 'Avalytics', 'role': 'Product Designer', 'blocks': section('collabs', 'Avalytics')}, None),
    ('prototypes', '/media/covers/prototypes.jpg', 1.2, 1, 0, {'title': 'Prototypes', 'role': 'Interaction Design', 'blocks': STUB}, '/media/covers/prototypes.mp4'),
    ('cisco', '/media/collabs/09.png', 1.2, .92, -1, {'title': 'Cisco Tetration', 'role': 'UX Design Consultant', 'blocks': section('collabs', 'Cisco Tetration')}, None),
    ('chatgpt', '/media/covers/chatgpt.png', 1.28, .8, 1, {'title': 'ChatGPT Extension', 'role': 'Creator', 'blocks': STUB}, None),
    ('practice', '/media/musescore/05.png', 1, .84, 1, {'title': 'Practice habits', 'role': 'Product Growth', 'blocks': section('musescore', 'Product Growth')}, None),
    ('motion', '/media/musegroup/04.jpg', .926, .74, -1, {'title': 'Animation language', 'role': 'Motion Design', 'blocks': section('musegroup', 'Animation language')}, '/media/musegroup/04.mp4'),
    ('transfers', '/media/raiffeisen-short/03.png', 1, .94, 0, {'title': 'Money transfers', 'role': 'Lead Product Designer', 'blocks': section('raiffeisen-short', 'Daily Banking: Complete Redesign')}, None),
    ('mobile', '/media/musescore/07.png', .86, .8, 1, {'title': 'MuseScore design system', 'role': 'System Design', 'blocks': section('musescore', 'System design')}, None),
    ('others', '/media/collabs/17.png', .8, .86, -1, {'title': 'Other projects', 'role': 'Product Designer', 'blocks': section('collabs', 'Other projects')}, None),
]
REAL = {'musescore', 'raiffeisen', 'muse-group'}
out = []
for slug, cover, ar, f, side, body, vid in P:
    im, src = image(cover)
    r, g, b = im.resize((1, 1), Image.BOX).getpixel((0, 0))
    out.append({'slug': slug, 'cover': src, 'video': vid and video(vid, 640), 'color': [r, g, b], 'ar': ar, 'f': f, 'side': side,
                'draft': slug not in REAL, 'meta': [], **body})
(OUT / 'data.js').write_text('// Собрано scripts/build-data.py из content/projects. Руками не править.\nwindow.PROJECTS = '
                             + json.dumps(out, ensure_ascii=False, indent=1) + ';\n')
print(len(out), 'projects')
