import express from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createItemModel } from './models/item.js';
import { itemsRouter } from './routes/items.js';

const clientDist = fileURLToPath(new URL('../client/dist/', import.meta.url));

export function createApp(connection) {
  const app = express();
  app.disable('x-powered-by');

  app.use('/api', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_request, response) => {
    const connected = connection.readyState === 1;
    response.status(connected ? 200 : 503).json({ data: { database: connected ? 'connected' : 'unavailable' } });
  });

  app.use('/api/items', express.json({ limit: '16kb' }), (request, response, next) => {
    if (connection.readyState !== 1) {
      return response.status(503).json({ error: { message: 'The database is temporarily unavailable.' } });
    }
    next();
  }, itemsRouter(createItemModel(connection)));

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: { message: 'API route not found.' } });
  });

  if (existsSync(join(clientDist, 'index.html'))) app.use(express.static(clientDist));

  app.use((error, _request, response, next) => {
    if (response.headersSent) return next(error);
    if (error.type === 'entity.parse.failed') {
      return response.status(400).json({ error: { message: 'The request contains invalid JSON.' } });
    }
    if (error.type === 'entity.too.large') {
      return response.status(413).json({ error: { message: 'The request body is too large.' } });
    }

    if (error.status >= 400 && error.status < 500) {
      return response.status(error.status).json({ error: { message: 'The request could not be processed.' } });
    }

    console.error(error);
    response.status(500).json({ error: { message: 'Something went wrong. Please try again.' } });
  });

  return app;
}
