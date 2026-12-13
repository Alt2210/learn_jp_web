import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { initialSchool } from '@learnjp/shared';
import { useApp } from '../apps/web/src/state/app-store';
import { readDraft, saveDraft } from '../apps/web/src/storage/drafts';

vi.mock('../apps/web/src/storage/drafts', () => ({
  readDraft: vi.fn(),
  saveDraft: vi.fn(async () => {}),
}));

const user = { id: 'owner', role: 'player', email: 'owner@example.test' };
const school = initialSchool('school', user.id, {
  principalName: 'Aki',
  schoolName: 'Sakura',
  entryLevel: 'new',
  dailyGoal: 10,
});

beforeEach(() => {
  useApp.setState(useApp.getInitialState(), true);
  useApp.setState({ user, school, csrf: 'test-csrf' });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it('retries a temporary failure with the original operation ID and version', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response('Unavailable', { status: 503 }))
    .mockResolvedValueOnce(Response.json({ school: { ...school, version: school.version + 1 } }));
  vi.stubGlobal('fetch', fetch);
  expect(await useApp.getState().action({ kind: 'level' })).toBe(false);
  expect(useApp.getState().pending?.userId).toBe(user.id);
  await useApp.getState().retry();
  const first = fetch.mock.calls[0][1];
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual(JSON.parse(first.body));
  expect(first.headers.get('x-csrf-token')).toBe('test-csrf');
  expect(useApp.getState().pending).toBeNull();
  expect(useApp.getState().school?.version).toBe(school.version + 1);
});

it('releases the pending operation when IndexedDB cannot save it', async () => {
  vi.mocked(saveDraft).mockRejectedValueOnce(new Error('quota'));
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  expect(await useApp.getState().action({ kind: 'level' })).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
  expect(useApp.getState().pending).toBeNull();
  expect(useApp.getState().error).toContain('thiết bị');
});

it('clears the cached identity when the server rejects the session', async () => {
  const removeItem = vi.fn();
  vi.stubGlobal('localStorage', { removeItem });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status: 401 })));
  await useApp.getState().load();
  expect(removeItem).toHaveBeenCalledWith('learnjp-user');
  expect(readDraft).not.toHaveBeenCalled();
  expect(useApp.getState()).toMatchObject({ ready: true, user: null, school: null, csrf: '' });
});

it('does not flag an action as unsynced while its request is still in flight', async () => {
  let respond!: (r: Response) => void;
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise<Response>((resolve) => (respond = resolve))),
  );
  const done = useApp.getState().action({ kind: 'level' });
  await vi.waitFor(() => expect(respond).toBeDefined());
  expect(useApp.getState()).toMatchObject({ syncing: true });
  expect(useApp.getState().pending).not.toBeNull();
  respond(Response.json({ school: { ...school, version: school.version + 1 } }));
  expect(await done).toBe(true);
  expect(useApp.getState()).toMatchObject({ syncing: false, pending: null });
});

it('shows the operation as unsynced once a send fails', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Unavailable', { status: 503 })));
  expect(await useApp.getState().action({ kind: 'level' })).toBe(false);
  expect(useApp.getState().syncing).toBe(false);
  expect(useApp.getState().pending).not.toBeNull();
});
