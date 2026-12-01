# Tårtfloppern 2026 – Regeringsbildningen

Ett flipperspel i webbläsaren med 90-talskänsla (punktmatrisdisplay, snabba flippers, knuff och TILT) och
tema Socialdemokraterna och regeringsbildningen 2026: tårtan som beställdes för tidigt, bråket med
Vänsterpartiet, Centerpartiets svek och alla varningar för SD-ministrar. Satiriskt fan-spel, inte officiellt
material från något parti.

Allt är egen kod och grafik ritad på canvas, med syntetiserade ljud. Bakgrundsmusiken är Internationalen
(Degeyters melodi från 1888, fri från upphovsrätt) spelad som chiptune. Inga beroenden och inget byggsteg.

### Egna ljudklipp och bilder

Vill du ha riktiga ljudklipp när man träffar Vänsterpartiets mål eller Centerns hål kan du lägga dem i
`sounds/vansterpartiet.mp3` och `sounds/centerpartiet.mp3` (även `.m4a`, `.ogg` och `.wav` fungerar).
Finns filerna spelas de i stället för syntljuden. På samma sätt ersätter `sounds/internationalen.mp3` chiptune-musiken,
och ett porträtt i `images/magdalena.webp` (eller `.jpg`/`.png`) visas mitt på bordet och stort när regeringen bildas.
Använd bara filer du har rätt att publicera.

## Spela

Öppna `index.html` via en webbserver, till exempel:

```sh
python3 -m http.server 8000
# öppna http://localhost:8000
```

ES-moduler fungerar inte från `file://`, så en server behövs. På GitHub Pages publiceras spelet automatiskt
från `main` via `.github/workflows/pages.yml`.

### Mobil

- Tryck på **vänster halva** av skärmen för vänster flipper, **höger halva** för höger flipper.
- Skjut in bollen genom att **hålla** på höger sida och **släppa**.
- **Knacka** lätt på telefonens vänstra, högra eller nedre kant för att knuffa bordet (rörelsesensorn).
  För många eller för hårda knackningar ger **TILT** och bollen går förlorad.
- På iPhone frågar Safari om lov att använda rörelsesensorn när du trycker på Starta.

### Dator

| Funktion | Tangenter |
| --- | --- |
| Vänster flipper | Vänster Shift, Z, ← |
| Höger flipper | Höger Shift, M, -, → |
| Skjutare (håll och släpp) | Mellanslag, Enter, ↓ |
| Knuff | A (vänster kant), D (höger kant), S / Mellanslag (underkant) |
| Ljud av/på | L |
| Musik av/på | N |
| Paus | P |

## Bordet

- **R-O-S-banorna** överst: tänd alla tre för högre bonusmultiplikator (upp till 5×) och +5 mandat.
  Flipprarna flyttar tända lampor (banbyte). Skjut in i den blinkande banan direkt för **skillshot**.
- **Tårtbumprarna**: 25 träffar ger **tårtkalas** (fira för tidigt) med dubbla poäng i 20 sekunder.
- **Halva blockerare** ovanför utbanorna gör det svårare att tappa bollen på sidorna.
- **Vänsterpartiets fällmål** (vänster, raketsången): fäll alla tre för +12 mandat. Tänder Baudins kickback i vänster utbana.
- **Centerns hål** (uppe till vänster, "Första torsdan i mars"): första gången lovar C stöd (+18 mandat), nästa gång kommer sveket (−18).
- **Rampen till Sveavägen 68** (mitten-vänster): tre rampskott ger valvaka och 3-bollars multiball. Under multiball ger rampen jackpott.
- **Högerblocket**: M, KD och L försöker också bilda regering. Båda blocken startar på 0 mandat.
  Tidöpartiernas mål uppe till höger, SD-bumpern (Denice Westerberg, stödröster) och **Stureplansloopen** ger
  högersidan mandat. Fem varv i loopen (hemliga samtal med C och SD) ger 195 mandat och regeringen Kristersson,
  och då börjar båda blocken om. Centerns svek flyttar 24 mandat till högersidan.
- **SD-varningarna** (höger): träffa alla tre för larm, +8 mandat och multiball.
- **175 mandat** ger regeringen Andersson: jackpott, extraboll, och nästa mandatperiod ger högre poäng.

## Kod

| Fil | Innehåll |
| --- | --- |
| `js/physics.js` | Kula mot väggar, cirklar och flippers, med delsteg för att undvika tunnling |
| `js/game.js` | Bordets geometri, regler, uppdrag och poäng |
| `js/render.js` | Ritning av bord, lampor, tårtbumprar, flippers och kulor |
| `js/dmd.js` | 128×32 punktmatrisdisplay med egen 5×7-font (inkl. Å, Ä, Ö) |
| `js/audio.js` | Ljudeffekter via WebAudio |
| `js/main.js` | Spelloop, tangentbord, pekskärm och rörelsesensor |
