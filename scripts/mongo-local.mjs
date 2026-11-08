import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
const dbPath = path.resolve('.local/mongo');
await mkdir(dbPath, { recursive: true });
const mongo = await MongoMemoryReplSet.create({
  binary: { version: '8.0.17', downloadDir: path.resolve('.cache/mongodb') },
  instanceOpts: [{ port: 27017, dbPath }],
  replSet: { name: 'rs0', count: 1, storageEngine: 'wiredTiger' },
});
console.log('MongoDB thật đang chạy, lưu dữ liệu tại ' + dbPath + '\n' + mongo.getUri('learnjp'));
for (const event of ['SIGINT', 'SIGTERM'])
  process.once(event, async () => {
    await mongo.stop({ doCleanup: false, force: false });
    process.exit(0);
  });
