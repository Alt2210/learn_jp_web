import { describe, it, expect } from 'vitest';
import {
  initialSchool,
  applyAction,
  placementError,
  finishReward,
  dayKey,
  schoolLevel,
  openingIndex,
} from '@learnjp/shared';
const fresh = () =>
  initialSchool('school', 'user', {
    principalName: 'Hiệu trưởng',
    schoolName: 'Sakura',
    entryLevel: 'new',
    dailyGoal: 10,
  });
describe('Luật học tập và phát triển trường', () => {
  it('giữ lưới mở ban đầu và ngăn chồng footprint', () => {
    const s = fresh();
    expect(s.plots).toEqual([4]);
    expect(
      placementError(s, { id: 'flower', kind: 'flowers', x: 10, y: 9, rotated: false }),
    ).toContain('đã có');
    expect(placementError(s, { id: 'x', kind: 'flowers', x: 0, y: 0, rotated: false })).toContain(
      'mở lô',
    );
  });
  it('chỉ mở lô liền kề đủ bài và số dư', () => {
    const s = fresh();
    expect(() => applyAction(s, { kind: 'plot', plot: 5 })).toThrow();
    s.lessons = ['n5_kana_1'];
    applyAction(s, { kind: 'plot', plot: 5 });
    expect(s.gold).toBe(50);
    expect(s.wood).toBe(70);
    expect(s.xp).toBe(25);
    expect(() => applyAction(s, { kind: 'plot', plot: 5 })).toThrow();
  });
  it('xoay ghế hoán đổi vùng chiếm và di chuyển không tốn phí', () => {
    const s = fresh();
    s.lessons = ['a'];
    applyAction(s, {
      kind: 'place',
      placement: { id: 'bench', kind: 'bench', x: 8, y: 8, rotated: true },
    });
    const gold = s.gold;
    applyAction(s, {
      kind: 'move',
      placement: { id: 'bench', kind: 'bench', x: 15, y: 14, rotated: true },
    });
    expect(s.gold).toBe(gold);
    expect(s.placements.filter((p) => p.id === 'bench')).toHaveLength(1);
  });
  it('8/8 cấp 1 thưởng lần đầu 72 vàng, 36 gỗ, 8 tri thức', () => {
    const s = fresh(),
      now = new Date('2026-11-08T02:00:00Z');
    const r = finishReward(s, 'runner', 1, 8, 8, true, now);
    expect(r).toEqual({ stars: 3, reward: { gold: 72, wood: 36, knowledge: 8, xp: 30 } });
    expect(finishReward(s, 'runner', 1, 8, 8, true, now).reward).toEqual({
      gold: 16,
      wood: 8,
      knowledge: 4,
      xp: 0,
    });
    expect(finishReward(s, 'runner', 1, 8, 8, true, now).reward.gold).toBe(0);
  });
  it('sao chỉ tăng, đúng 3/4 đạt một sao, kết thúc sớm không thưởng', () => {
    const s = fresh();
    expect(finishReward(s, 'reading', 1, 3, 4, true).stars).toBe(1);
    expect(finishReward(s, 'runner', 1, 4, 8, false).reward.gold).toBe(0);
    finishReward(s, 'reading', 1, 4, 4, true);
    finishReward(s, 'reading', 1, 3, 4, true);
    expect(s.bestStars['reading.1']).toBe(3);
  });
  it('ngày nghiệp vụ dùng múi giờ Việt Nam', () => {
    expect(dayKey(new Date('2026-11-07T17:01:00Z'))).toBe('2026-11-08');
  });
  it('dự án đón lớp kiểm tra điều kiện và không nhận lại', () => {
    const s = fresh();
    s.lessons = ['a'];
    applyAction(s, { kind: 'opening', index: 0 });
    expect(openingIndex(s)).toBe(1);
    expect(() => applyAction(s, { kind: 'opening', index: 0 })).toThrow();
    expect(() => applyAction(s, { kind: 'opening', index: 1 })).toThrow();
  });
  it('cấp và quà cấp không phát lặp', () => {
    const s = fresh();
    s.xp = 240;
    expect(schoolLevel(s)).toBe(3);
    applyAction(s, { kind: 'level' });
    expect(s.gold).toBe(160);
    expect(s.wood).toBe(140);
    expect(() => applyAction(s, { kind: 'level' })).toThrow();
  });
});
