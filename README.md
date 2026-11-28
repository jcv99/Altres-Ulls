# Altres Ulls

Amb Node.js 24 i npm, instal·leu les dependències i engegueu el servidor de desenvolupament.

```sh
npm ci
npm run dev
```

Obriu http://127.0.0.1:5173. El servidor també exposa `GET /api/health`.

Per provar la versió compilada, executeu `npm run build` i després `npm start`.

La base inicial inclou la pantalla d'entrada i el servidor local. La partida i la integració amb Gemini estan pendents. A és el responsable d'integració.
