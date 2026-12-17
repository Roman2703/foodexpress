import { createApp } from './app';
import { seedIfEmpty } from './db/seed';

const PORT = Number(process.env.PORT ?? 4000);
const { app, container } = createApp();
seedIfEmpty(container).then(() =>
  app.listen(PORT, () => console.log(`FoodExpress API: http://localhost:${PORT}/api`)));
