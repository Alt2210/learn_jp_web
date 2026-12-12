import { z } from 'zod';
import { ITEMS } from './school-catalog';
export const profileSchema = z.object({
  principalName: z.string().trim().min(2).max(30),
  schoolName: z.string().trim().min(2).max(40),
  entryLevel: z.enum(['new', 'kana', 'n5', 'n4plus']),
  dailyGoal: z.union([
    z.literal(5),
    z.literal(10),
    z.literal(15),
    z.literal(20),
    z.literal(30),
    z.literal(50),
  ]),
});
export const registerSchema = profileSchema.extend({
  email: z
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(6).max(128),
});
export const ACTION_SCHEMA = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('plot'), plot: z.number().int().min(0).max(8) }),
  ...(['place', 'move'] as const).map((kind) =>
    z.object({
      kind: z.literal(kind),
      placement: z.object({
        id: z.string().min(1).max(100),
        kind: z.enum(ITEMS.map((i) => i.kind) as [string, ...string[]]),
        x: z.number().int(),
        y: z.number().int(),
        rotated: z.boolean(),
      }),
    }),
  ),
  z.object({ kind: z.literal('upgrade'), facility: z.enum(['fac_1', 'fac_2', 'fac_3']) }),
  ...(['opening', 'chapter'] as const).map((kind) =>
    z.object({ kind: z.literal(kind), index: z.number().int().min(0).max(5) }),
  ),
  z.object({ kind: z.literal('level') }),
  z.object({ kind: z.literal('quest'), quest: z.string().max(40) }),
  z.object({ kind: z.literal('profile'), profile: profileSchema }),
]);
