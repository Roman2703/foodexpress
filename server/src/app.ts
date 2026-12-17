import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { createContainer } from './container';
import { buildRouter } from './controllers/routes';
import { errorHandler } from './middleware/auth';

export function createApp() {
  const container = createContainer();
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api', buildRouter(container));
  app.use('/api', (_req, res) => { res.status(404).json({ error: 'Маршрут не знайдено' }); });

  // У продакшн-режимі сервер віддає зібраний React-клієнт
  const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }
  app.use(errorHandler);
  return { app, container };
}
