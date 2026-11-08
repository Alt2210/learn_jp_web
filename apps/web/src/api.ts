import { openDB } from 'idb';
import { create } from 'zustand';
import type { School, SchoolAction } from '@learnjp/shared';
export interface User {
  id: string;
  email: string;
  role: string;
}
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
export async function api<T = any>(url: string, init: RequestInit = {}): Promise<T> {
  const csrf = useApp.getState().csrf;
  const response = await fetch('/api' + url, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(csrf ? { 'x-csrf-token': csrf } : {}),
      ...init.headers,
    },
  });
  const data = await response.json().catch(() => ({ message: 'Máy chủ chưa phản hồi.' }));
  if (!response.ok) {
    const error = new Error(data.message || 'Không thực hiện được thao tác.') as Error & {
      status: number;
    };
    error.status = response.status;
    throw error;
  }
  return data;
}
interface Store {
  user: User | null;
  school: School | null;
  csrf: string;
  ready: boolean;
  offline: boolean;
  toast: string;
  error: string;
  pending: { id: string; userId: string; version: number; action: SchoolAction } | null;
  set: (s: Partial<Store>) => void;
  load: () => Promise<void>;
  refresh: () => Promise<void>;
  applySchool: (s: School) => void;
  action: (a: SchoolAction) => Promise<boolean>;
  retry: () => Promise<void>;
  notify: (message: string) => void;
}
export const useApp = create<Store>((set, get) => ({
  user: null,
  school: null,
  csrf: '',
  ready: false,
  offline: false,
  toast: '',
  error: '',
  pending: null,
  set,
  notify(message) {
    set({ toast: message });
    setTimeout(() => {
      if (get().toast === message) set({ toast: '' });
    }, 4500);
  },
  applySchool(s) {
    if (s.ownerId !== get().user?.id) return;
    const current = get().school;
    if (!current || current.version <= s.version) {
      set({ school: s });
      void saveDraft('school:' + s.ownerId, s).catch(() => {});
    }
  },
  async load() {
    try {
      const me = await api('/auth/me');
      set({ user: me.user, csrf: me.csrf, offline: false });
      localStorage.setItem('learnjp-user', JSON.stringify(me.user));
      await get().refresh();
      const pending = await readDraft<Store['pending']>('pending:' + me.user.id);
      if (pending?.userId === me.user.id) set({ pending });
    } catch (e: any) {
      if (!e.status || e.status >= 500) {
        try {
          const user = JSON.parse(localStorage.getItem('learnjp-user') || 'null');
          const school = user ? await readDraft<School>('school:' + user.id) : null;
          if (school) set({ user, school, offline: true });
        } catch {}
      }
    } finally {
      set({ ready: true });
    }
  },
  async refresh() {
    const s = await api<School>('/school');
    get().applySchool(s);
    set({ offline: false });
  },
  async action(action) {
    const s = get().school,
      user = get().user;
    if (!s || !user) return false;
    if (get().offline) {
      set({ error: 'Cần kết nối máy chủ để xác nhận thao tác.' });
      return false;
    }
    if (get().pending) {
      set({ error: 'Một thao tác đang chờ xác nhận. Hãy thử đồng bộ trước.' });
      return false;
    }
    const pending = { id: crypto.randomUUID(), userId: user.id, version: s.version, action };
    set({ pending, error: '' });
    await saveDraft('pending:' + user.id, pending);
    try {
      await get().retry();
      get().notify('Đã lưu thay đổi vào trường.');
      return true;
    } catch {
      return false;
    }
  },
  async retry() {
    const p = get().pending;
    if (!p || p.userId !== get().user?.id) return;
    try {
      const r = await api('/school/action', {
        method: 'POST',
        body: JSON.stringify({ operationId: p.id, version: p.version, action: p.action }),
      });
      if (get().user?.id !== p.userId) return;
      get().applySchool(r.school);
      set({ pending: null, error: '' });
      await saveDraft('pending:' + p.userId, null);
    } catch (e: any) {
      if (e.status) {
        set({ pending: null });
        await saveDraft('pending:' + p.userId, null);
        await get()
          .refresh()
          .catch(() => {});
      }
      set({ error: e.message });
      throw e;
    }
  },
}));
export async function authSuccess(data: any) {
  useApp.setState({
    user: data.user,
    csrf: data.csrf,
    offline: false,
    error: '',
    school: null,
    pending: null,
  });
  localStorage.setItem('learnjp-user', JSON.stringify(data.user));
  await useApp.getState().refresh();
}
export async function logout() {
  await api('/auth/logout', { method: 'POST' }).catch(e=>{if(e.status!==401)throw e});
  localStorage.removeItem('learnjp-user');
  useApp.setState({ user: null, school: null, csrf: '', pending: null });
}
