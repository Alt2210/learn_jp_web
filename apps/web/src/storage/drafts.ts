import { openDB } from 'idb';
const cache = openDB('learnjp-web-v1', 1, {
  upgrade(db) {
    db.createObjectStore('snapshots');
  },
});
export async function saveDraft(key: string, value: unknown) {
  await (await cache).put('snapshots', value, key);
}
export async function readDraft<T>(key: string): Promise<T | undefined> {
  return (await cache).get('snapshots', key);
}
