import 'dotenv/config';
import path from 'node:path';
import dotenv from 'dotenv';
dotenv.config({ path: path.resolve('../../.env'), quiet: true });
import { createApp } from './app';
createApp()
  .then((app) => app.listen(Number(process.env.PORT || 3001), process.env.HOST || '127.0.0.1'))
  .then(() => console.log('Learn JP API: http://localhost:' + Number(process.env.PORT || 3001)))
  .catch((e) => {
    console.error('Không khởi động được API:', e.message);
    process.exitCode = 1;
  });
