#!/usr/bin/env python3
"""Erzeugt build/splash.bmp (Startbild der portablen EXE) mit der Version aus package.json.
Bei jedem Bau neu ausfuehren: python3 make-splash.py  (benoetigt Pillow und die Schrift Inter)"""
import json, sys
from PIL import Image, ImageDraw, ImageFont
v = json.load(open('package.json'))['version']
W, H = 440, 300
im = Image.new('RGB', (W, H), '#ffffff'); d = ImageDraw.Draw(im)
d.rectangle([0, 0, W, 4], fill='#e78f0a')
d.rectangle([0, 0, W - 1, H - 1], outline='#c9d1da'); d.rectangle([0, 0, W, 4], fill='#e78f0a')
logo = Image.open('assets/logo.png').convert('RGBA'); lw = 380; lh = round(logo.height * lw / logo.width)
logo = logo.resize((lw, lh), Image.LANCZOS); im.paste(logo, ((W - lw) // 2, 52), logo)
d.line([(30 + 10, 52 + lh + 30), (W - 40, 52 + lh + 30)], fill='#d5dbe2')
f = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
big = ImageFont.truetype(f % 'SemiBold', 17); sm = ImageFont.truetype(f % 'Regular', 12)
def center(t, y, font, fill):
    w = d.textlength(t, font=font); d.text(((W - w) / 2, y), t, font=font, fill=fill)
center('WVT Countdown', 52 + lh + 44, big, '#254562')
center('Version %s wird gestartet' % v, H - 34, sm, '#60788d')
im.save('build/splash.bmp', 'BMP'); print('splash.bmp fuer Version', v)
