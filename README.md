# Altres Ulls

Amb Node.js 24 i npm, instal·leu les dependències i engegueu el servidor de desenvolupament.

```sh
npm ci
npm run dev
```

Obriu http://127.0.0.1:5173. El servidor també exposa `GET /api/health`.

Per provar la versió compilada, executeu `npm run build` i després `npm start`.

El frontend inclou la benvinguda, els protagonistes, les dues escenes, la continuïtat narrativa i un recorregut local de desenvolupament. Les conseqüències de mostra estan basades en els exemples canònics del contracte i s'identifiquen com a fixtures; el motor compartit i la interpretació real amb Gemini encara no estan connectats. La previsualització de quatre opcions també utilitza dades d'exemple, mai una resposta presentada com a sortida real de la IA.

Durant el joc, la plaça ocupa tota la pantalla. Les targetes de diàleg utilitzen els guions de `scenes.csv`; els controls CA/ES canvien el text i l'àudio de cada situació. Cada targeta té reproducció i desplegament de text propis. Els MP3 s'empaqueten localment a `public/audio/`.

Consulteu [docs/FRONTEND-INTEGRATION.md](docs/FRONTEND-INTEGRATION.md) per a la diferència entre el contracte actual `matched`/`clarify` i el flux futur de quatre opcions.
