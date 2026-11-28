import express from 'express';
import { fileURLToPath } from 'node:url';
import { app } from './app.ts';

if (process.argv.includes('--dev')) {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true } });
  app.use(vite.middlewares);
} else {
  app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
}

const port = Number(process.env.PORT ?? 5173);
app.listen(port, '127.0.0.1', () => {
  console.log(`Altres Ulls · http://127.0.0.1:${port}`);
});
