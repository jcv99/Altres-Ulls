# Estat · lot 1 (Laia + terrassa de Sant Joan)

Data: 2026-11-28. Prompt en anglès a `prompts/`. Els originals d’aquest lot es conserven a [`imatges/Vell/`](imatges/Vell/).

Els retrats del web es deriven dels PNG acabats en `1.png` del lot [`characters-reference-style`](imatges/characters-reference-style/). El retrat de la Mar prové de `mar1.png`. Les versions WebP de cos sencer i els retalls de cara són a `public/art/characters/`.

Els 11 fons del web provenen del lot local `imatges/backgrounds-reference-style/`. Cada PNG del lot es correspon, pel mateix identificador de situació, amb el WebP de `public/art/backgrounds/`. Totes les escenes d’una situació comparteixen el seu fons. La portada fa servir `placa.webp`.

[`fons-escenes.json`](prompts/fons-escenes.json) recull 62 prompts per a il·lustracions específiques d’escena. Els identificadors d’escena es vinculen amb els de situació a `content/scenes.csv`. El registre del lot local identifica les imatges resultants per situació i no recull el text exacte dels 11 prompts de generació.

## Fet

| Fitxer | Què és | node_id |
|---|---|---|
| `laia-figura.png` | Laia de cos sencer, fons crema pla (1664×2496) | 468388573319472 |
| `laia-figura-sans-fons.png` | El mateix retallat, PNG transparent (1664×2496) | 468388927865064 |
| `placa-terrassa-mestra.jpg` | Mestra de la plaça, 16:9, 5472×3072, buida de persones | 468388927865055 |
| `placa-terrassa-mestra-2304x1296.jpg` | La mateixa mestra al llenç fixat (2304×1296) | — (reescalat) |
| `placa-terrassa-obert.jpg` | Pass obert: taules i cadires escampades | 468390263246923 |
| `placa-terrassa-estret.jpg` | Pass estret: filera tensa, cadira treta endavant | 468390354608258 |
| `placa-terrassa-estret-cadira.jpg` | La cadira que barra el pas, sola a la franja central | 468390263246953 |
| `placa-terrassa-laia.jpg` | Composit intermedi: Laia davant la terrassa (intermediar) | 468389637922902 |

Les dues disposicions comparteixen càmera, horitzó, llum i paving: surt d'editar la mateixa mestra.

## Comprovació a mida de mòbil (390 px d'amplada)

- Cara: es llegeix. Cap relatiu gran, galtes amb aiguada.
- Caminador: sencer, quatre rodes, tub verd.
- Mans: **no es llegeixen** al compost intermedi (masses fosques sobre els punys).
- Pas entre cadires: **no es llegeix** al compost intermedi. La cadira que barra el pas sí que es llegeix
  a `placa-terrassa-estret-cadira.jpg`, que és la peça que ha de moure's amb la història.

## Bloquejat

Crèdit de generació (err_code 402): no hi ha saldo per pagar la composició final (Laia al costat
de la cadira) ni el retrat de pit en amunt. Cal recarregar crèdits comprats i reprendre.

## Següent pas (quan hi hagi saldo)

1. Composición final: `Picture 1` = Laia transparent, `Picture 2` = `placa-terrassa-estret-cadira.jpg`.
   Laia omple ~1/2 d'alçada, mans sobre els punys, peu al mateix pla que la cadira.
2. Retrat de pit en amunt per a la fitxa de repartiment (3:4).
3. Després: capes far/mitjà/primer en webp i proves de moviment (±4/±12/±24 px).
