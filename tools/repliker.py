#!/usr/bin/env python3
"""Förinspelar spelets pratbubblor som mp3 med fria neurala svenska Piper-röster.
Rösterna är vanliga syntetröster, ingen imitation av riktiga personer.

  pip install piper-tts
  Ladda ner till tools/rostmodeller/ från huggingface.co/rhasspy/piper-voices (sv/sv_SE/...):
    sv_SE-nst-medium.onnx(.json)   mansröst, CC0
    sv_SE-alma-medium.onnx(.json)  kvinnoröst, CC BY 4.0
  python3 tools/repliker.py [modellmapp]
Kräver ffmpeg med rubberband."""
import json, re, subprocess, tempfile, os, sys
LINES = {
  'baudin': ['BESTÄLL TÅRTAN, VI HAR VUNNIT!', 'JAG RÄDDAR BOLLEN!', 'KICKBACKEN ÄR TÄND!', 'LUGN, JAG FIXAR DET!'],
  'magdalena': ['INGA MINISTERPOSTER TILL V!', 'TACK CENTERN!', 'NU BILDAR VI REGERING!'],
  'kristersson': ['ORDNING OCH REDA!', 'HEMLIGA SAMTAL', 'TACK STUREPLAN!'],
  'busch': ['VI ÄR REDO ATT REGERA!'],
  'mohamsson': ['MEN INTE MED SD... VÄL?'],
  'thand-ringqvist': ['DÅ GÅR VI TILL HÖGER!', 'VI BYTER SIDA!'],
  'westerberg': ['VI STÖDJER HÖGERSIDAN!'],
}
# hur raden uttalas, när det skiljer sig från texten i bubblan
SPOKEN = {
  'INGA MINISTERPOSTER TILL V!': 'Inga ministerposter till Vänsterpartiet!',
  'MEN INTE MED SD... VÄL?': 'Men inte med S D... väl?',
  'KICKBACKEN ÄR TÄND!': 'Kickbäcken är tänd!',
  'HEMLIGA SAMTAL': 'Hemliga samtal.',
}
# modell, tonhöjd (1 = oförändrad), bevara formanter, talhastighet (length scale, >1 = långsammare)
STYLE = {
  'baudin':          ('nst', 0.80, False, 0.94),   # supermörk
  'kristersson':     ('nst', 1.06, True, 0.76),
  'magdalena':       ('alma', 0.84, True, 0.88),
  'busch':           ('alma', 1.16, True, 0.84),
  'mohamsson':       ('alma', 1.12, True, 0.92),
  'thand-ringqvist': ('alma', 1.20, True, 0.92),
  'westerberg':      ('alma', 1.24, True, 0.85),
}
def slug(who, text):
  t = re.sub(r'\d+/\d+', '', text.lower())
  t = t.translate(str.maketrans('åäöé', 'aaoe'))
  return who + '_' + re.sub(r'[^a-z0-9]+', '-', t).strip('-')
here = os.path.dirname(os.path.abspath(__file__))
models = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, 'rostmodeller')
out = os.path.join(here, '..', 'sounds', 'repliker')
os.makedirs(out, exist_ok=True)
keys = []
for who, lines in LINES.items():
  model, pitch, keepf, length = STYLE[who]
  for line in lines:
    k = slug(who, line)
    text = SPOKEN.get(line) or line.capitalize()
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
      subprocess.run([sys.executable, '-m', 'piper', '-m', os.path.join(models, f'sv_SE-{model}-medium.onnx'),
                      '-f', w.name, '--length-scale', str(length), '--noise-scale', '0.6', '--noise-w-scale', '0.75'],
                     input=text.encode(), check=True, capture_output=True)
      chain = []
      if pitch != 1:
        chain.append(f"rubberband=pitch={pitch}:formant={'preserved' if keepf else 'shifted'}:pitchq=quality")
      # lite närvaro och luft, sedan jämn ljudnivå
      chain += ['highpass=f=70', 'equalizer=f=3500:t=q:w=1.2:g=2.5', 'highshelf=f=8000:g=2' if model == 'alma' else 'highshelf=f=8000:g=0.5',
                'aresample=44100', 'loudnorm=I=-15:TP=-1.5']
      subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w.name, '-af', ','.join(chain), '-ac', '1', '-b:a', '80k',
                      os.path.join(out, k + '.mp3')], check=True)
    keys.append(k)
json.dump(keys, open(os.path.join(out, 'index.json'), 'w'), ensure_ascii=False, indent=0)
print(len(keys), 'repliker')
