Valfria ljudfiler (mp3, m4a, ogg eller wav):

- `internationalen.mp3`: bakgrundsmusik som ersätter chiptune-versionen
- `vansterpartiet.mp3`: spelas när man träffar Vänsterpartiets mål
- `centerpartiet.mp3`: spelas när bollen går i Centerns hål

Filnamnen `Centerpartiet_Annie_Loof.mp3`, `Internationalen_Socialdemokraternas_Jubileumskor.mp3` och `vänsterpartiet.mp3` fungerar också. Saknas en fil används spelets syntetiserade ljud.

## repliker/

Förinspelade pratbubblor, skapade med `python3 tools/repliker.py` (espeak-ng med de fria MBROLA-rösterna sw1 och sw2). Vanliga syntetröster, ingen imitation av riktiga personer. De spelas som vanliga ljud, så de fungerar även i Safari på iPhone där webbläsarens talsyntes ofta är spärrad. Repliker som saknas här läses upp med webbläsarens talsyntes.
