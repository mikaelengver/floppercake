#!/usr/bin/env python3
"""Förinspelar spelets pratbubblor som mp3 (espeak-ng + MBROLA sw1/sw2, ingen imitation).
Kör: sudo apt install espeak-ng mbrola mbrola-sw1 mbrola-sw2 ffmpeg && python3 tools/repliker.py"""
import json, re, subprocess, tempfile, os
LINES = {
  'baudin': ['BESTÄLL TÅRTAN, VI HAR VUNNIT!', 'JAG RÄDDAR BOLLEN!', 'KICKBACKEN ÄR TÄND!', 'LUGN, JAG FIXAR DET!'],
  'magdalena': ['INGA MINISTERPOSTER TILL V!', 'TACK CENTERN!', 'NU BILDAR VI REGERING!'],
  'kristersson': ['ORDNING OCH REDA!', 'HEMLIGA SAMTAL', 'TACK STUREPLAN!'],
  'busch': ['VI ÄR REDO ATT REGERA!'],
  'mohamsson': ['MEN INTE MED SD... VÄL?'],
  'thand-ringqvist': ['DÅ GÅR VI TILL HÖGER!', 'VI BYTER SIDA!'],
  'westerberg': ['VI STÖDJER HÖGERSIDAN!'],
}
# röst, espeak-tonhöjd, hastighet, extra tonhöjdsfaktor (ffmpeg)
STYLE = {
  'baudin': ('mb-sw1', 25, 150, 0.82),
  'kristersson': ('mb-sw1', 45, 165, 1.0),
  'magdalena': ('mb-sw2', 40, 160, 0.97),
  'busch': ('mb-sw2', 60, 175, 1.04),
  'mohamsson': ('mb-sw2', 55, 150, 1.0),
  'thand-ringqvist': ('mb-sw2', 50, 180, 1.02),
  'westerberg': ('mb-sw2', 65, 170, 1.06),
}
def slug(who, text):
  t = re.sub(r'\d+/\d+', '', text.lower())
  t = t.translate(str.maketrans('åäöé', 'aaoe'))
  return who + '_' + re.sub(r'[^a-z0-9]+', '-', t).strip('-')
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, '..', 'sounds', 'repliker')
os.makedirs(out, exist_ok=True)
keys = []
for who, lines in LINES.items():
  v, p, s, f = STYLE[who]
  for line in lines:
    k = slug(who, line)
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
      subprocess.run(['espeak-ng', '-v', v, '-p', str(p), '-s', str(s), line.lower(), '-w', w.name], check=True)
      af = f'asetrate=16000*{f},aresample=44100,atempo={1/f:.3f},loudnorm=I=-14' if f != 1 else 'aresample=44100,loudnorm=I=-14'
      subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w.name, '-af', af, '-ac', '1', '-b:a', '64k', os.path.join(out, k + '.mp3')], check=True)
    keys.append(k)
json.dump(keys, open(os.path.join(out, 'index.json'), 'w'), ensure_ascii=False, indent=0)
print(len(keys), 'repliker')
