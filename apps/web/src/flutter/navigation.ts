import type { Lesson } from '@learnjp/shared';
export type Route = { name: string; activity?: string; level?: number; lesson?: Lesson };
export type Nav = { push: (r: Route) => void; back: () => void };
