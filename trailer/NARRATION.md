# Veus i música del tràiler

Les veus provenen de les gravacions catalanes d’ElevenLabs que es distribueixen amb el joc. Al tall de 29,9 segons, la Laia parla del segon 2,667 al 6,433, en Ferran del 6,733 al 9,000 i la Mar del 9,200 al 12,067. Els intertítols porten el fil narratiu entre les intervencions.

| Subtítol al muntatge llarg | Veu | Text | Gravació del joc i fragment |
| --- | --- | --- | --- |
| 00:07,167–00:10,933 | Laia | Puc anar sola, però necessito un espai on càpiga el caminador. | `content/terrassa/ca/02_laia.mp3` · 00:01,810–00:05,450 |
| 00:11,233–00:13,500 | Ferran | Si trec taules, perdo clients. | `content/terrassa/ca/03_ferran.mp3` · 00:00,090–00:02,250 |
| 00:13,700–00:16,567 | Mar | I nosaltres necessitem aquest racó per assajar. | `content/terrassa/ca/04_mar.mp3` · 00:00,140–00:02,900 |
| 00:44,367–00:47,167 | Joan | Ja estic despert, ja. Podeu parlar de mi amb mi, eh? | `content/bib_d1_mati/ca/04_joan.mp3` · 00:00,000–00:02,700 |

La partitura original sintetitza un piano de feltre, cordes i un pols greu. El motiu de la plaça reapareix amb el títol i la música baixa quan entra una veu. La pista final estèreo de 72 segons és a `public/sound/mix.mp3`.

Des de l’arrel del repositori, `python3 trailer/prepare-audio.py` torna a generar la pista amb FFmpeg i FFprobe. El guió de muntatge comprova les cites al catàleg i calcula els temps a partir de les mostres descodificades, a 30 fotogrames per segon. El tall breu reutilitza fragments de la mescla i desplaça les entrades segons `short-edit.json`. `npm run render`, dins de `trailer/`, escriu el fitxer SRT a la carpeta de la nova revisió.
