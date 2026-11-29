# Tràiler d’Altres Ulls

Tràiler de 29,9 segons en català. El muntatge combina les il·lustracions d’Altres Ulls, una partida capturada amb Chromium i les tres veus de la terrassa amb subtítols.

## Obriu el muntatge i exporteu-lo

Des de `trailer/`, amb Node.js 24:

```sh
npm ci
npm run studio
npm run render
```

Cada exportació reserva la següent carpeta numèrica disponible a `out/`. `npm run render` hi desa `altres-ulls-ca-4k.mp4` a 3840 × 2160 i 30 fps, `altres-ulls-ca-preview.mp4` a 960 × 540, `thumbnail.png` i `subtitles-ca.srt`. Les dues versions del vídeo són en H.264 amb àudio AAC i subtítols integrats en català. Es conserven totes les carpetes de revisions anteriors.

`npm run preview`, `npm run thumbnail` i `npm run teaser` també creen una carpeta numerada per al fitxer corresponent. El teaser dura 15 segons.

El muntatge de 72 segons es pot obrir des de la carpeta «Arxiu» de Remotion Studio, amb la composició `AltresUllsTrailer72s`.

## Fonts i edició

- [Storyboard](STORYBOARD.md) i [guió de veu](NARRATION.md). `short-edit.json` fixa els talls del muntatge breu i governa la sincronització del fitxer de subtítols. `Illustrated.tsx` anima la plaça i `Gameplay.tsx` munta la partida.
- Les il·lustracions provenen del joc i de `docs/ilustracio/imatges/`. Les veus d’ElevenLabs són fragments dels fitxers catalans originals. La música és una composició sintetitzada localment i es rebaixa durant el diàleg.
- El tall breu fa servir `laia1.png`, `ferran1.png` i `mar1.png` a la plaça, i els altres deu retrats numerats al pla del repartiment. Podeu substituir un PNG de `docs/ilustracio/imatges/characters-reference-style/` per un altre de proporció 2:3 amb fons transparent i conservar-ne l’encaix.
- El tram de la decisió reprodueix la resposta original de la intel·ligència artificial a la proposta «Podríem moure una taula perquè la Laia pugui passar?». La captura actualitzada reprodueix aquesta resposta al joc amb els textos nous. El jugador confirma la proposta a la UI abans que el joc mostri els efectes.
- La comparativa del concert segueix dues partides separades a la UI real. Es reprodueix una interpretació predefinida per a cada branca i el motor aplica les conseqüències habituals després de la confirmació. El muntatge fa servir les captures, les veus i la mescla locals per renderitzar.
- Per tornar a capturar el joc, amb el servidor engegat i Chromium disponible, executeu `npm run capture -- --b-roll` des de `trailer/`. Podeu definir `CAPTURE_CHROMIUM` amb el camí del navegador i `CAPTURE_GAME_URL` amb l’adreça del servidor de captura.
- Per capturar el torn central, prepareu l’enregistrador de Chromium amb `npx playwright install ffmpeg` i tingueu `ffmpeg` al `PATH` per codificar `decision.webm`. Executeu `npm run capture -- --live-decision` des de `trailer/`. Aquesta captura fa una crida real al model.
