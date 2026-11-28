import express from 'express';
import { fileURLToPath } from 'node:url';
import { app } from './app.ts';

// Las rutas de API se registran en app.ts antes de servir Vite o dist.
// Mantener el mismo origen y puerto permite recuperar la partida del navegador.
if (process.argv.includes('--dev')) {
  // En desarrollo, cargar Vite bajo demanda y montar sus middlewares en el mismo servidor HTTP.
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true } });
  app.use(vite.middlewares);
} else {
  // En producción, resolver dist respecto a este módulo para que la ruta sea independiente del directorio de arranque.
  app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
}

// Leer PORT del entorno o utilizar el puerto habitual de la demo local.
const port = Number(process.env.PORT ?? 5173);
// Escuchar en la interfaz local y mostrar la URL en cuanto el servidor acepte conexiones.
app.listen(port, '127.0.0.1', () => {
  console.log(`Altres Ulls · http://127.0.0.1:${port}`);
});
