import { createApp } from './app';
import db, { initDb } from './db';

initDb();

const app = createApp(db);
const port = 3000;

app.listen(port, '0.0.0.0', () => {
  // FIX-13: avoid noisy startup logs in production (Docker sets NODE_ENV=production)
  if (process.env.NODE_ENV !== 'production') {
    console.log(`Server is running on http://localhost:${port}`);
  }
});
