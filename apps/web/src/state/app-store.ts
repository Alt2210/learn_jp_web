import { create } from 'zustand';
import type { School, SchoolAction } from '@learnjp/shared';
import { request } from '../api/request';
import { readDraft, saveDraft } from '../storage/drafts';
export interface User {
  id: string;
  email: string;
  role: string;
}
interface AuthSession {
  user: User;
  csrf: string;
}
export function api<T = any>(url: string, init: RequestInit = {}) {
  return request<T>(url, init, useApp.getState().csrf);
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
  /** True while the pending operation is being sent; the unsynced banner waits for a failure. */
  syncing: boolean;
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
  syncing: false,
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
      const me = await api<AuthSession>('/auth/me');
      set({ user: me.user, csrf: me.csrf, offline: false });
      localStorage.setItem('learnjp-user', JSON.stringify(me.user));
      await get().refresh();
      const pending = await readDraft<Store['pending']>('pending:' + me.user.id);
      if (pending?.userId === me.user.id && get().user?.id === me.user.id) set({ pending });
    } catch (e: any) {
      if (e.status === 401) {
        localStorage.removeItem('learnjp-user');
        set({ user: null, school: null, csrf: '', pending: null, offline: false });
      } else if (!e.status || e.status >= 500) {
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
    try {
      await saveDraft('pending:' + user.id, pending);
    } catch {
      if (get().pending?.id === pending.id)
        set({ pending: null, error: 'Không thể lưu thao tác trên thiết bị.' });
      return false;
    }
    try {
      await get().retry();
      if (get().user?.id !== user.id) return false;
      get().notify('Đã lưu thay đổi vào trường.');
      return true;
    } catch {
      return false;
    }
  },
  async retry() {
    const p = get().pending;
    if (!p || p.userId !== get().user?.id) return;
    set({ syncing: true });
    try {
      const r = await api<{ school: School }>('/school/action', {
        method: 'POST',
        body: JSON.stringify({ operationId: p.id, version: p.version, action: p.action }),
      });
      if (get().user?.id !== p.userId || get().pending?.id !== p.id) return;
      get().applySchool(r.school);
      set({ pending: null, error: '' });
      await saveDraft('pending:' + p.userId, null);
    } catch (e: any) {
      if (get().pending?.id !== p.id) throw e;
      if (e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429) {
        set({ pending: null });
        await saveDraft('pending:' + p.userId, null);
        await get()
          .refresh()
          .catch(() => {});
      }
      set({ error: e.message });
      throw e;
    } finally {
      set({ syncing: false });
    }
  },
}));
export async function authSuccess(data: AuthSession) {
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
  await api('/auth/logout', { method: 'POST' }).catch((e) => {
    if (e.status !== 401) throw e;
  });
  localStorage.removeItem('learnjp-user');
  useApp.setState({ user: null, school: null, csrf: '', pending: null });
}
