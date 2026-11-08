import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
test('all ten Flutter activities open and return through the pause flow', async ({ page }) => {
  test.setTimeout(180000);
  await fs.mkdir('.local/parity', { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const response = await page.request.post('/api/auth/register', {
    data: {
      principalName: 'Trinh',
      schoolName: 'Sakura QA',
      entryLevel: 'new',
      dailyGoal: 10,
      email: 'rooms-' + Date.now() + '@example.test',
      password: '123456',
    },
  });
  expect(response.ok()).toBe(true);
  const auth = await response.json();
  await page.request.post('/api/school/story', {
    headers: { 'x-csrf-token': auth.csrf },
    data: {},
  });
  await page.goto('/');
  await expect(page.locator('.f-dock')).toBeVisible();
  const modes = [
    ['runner', 'Đại Hội Thể Thao'],
    ['catch', 'Lễ Hội Văn Hóa'],
    ['arrange', 'Giờ Trực Nhật'],
    ['verb', 'Giờ Ăn Trưa'],
    ['drawing', 'CLB Thư Pháp'],
    ['locker', 'Tủ Đựng Giày'],
    ['listening', 'CLB Phát Thanh'],
    ['dictation', 'Kỳ Thi Nghe'],
    ['dialogue', 'Trò Chuyện Hành Lang'],
    ['reading', 'Thư Viện Bí Ẩn'],
  ];
  for (const width of [390, 1366]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 768 });
    await page.getByRole('button', { name: 'Minigame', exact: true }).click();
    for (const [id, label] of modes) {
      await page.getByRole('button', { name: new RegExp(label) }).click();
      await page.getByRole('button', { name: 'MÀN 1: DỄ', exact: true }).click();
      await expect(page.locator('.f-activity')).toBeVisible();
      await expect(page.getByText('Đang tải câu hỏi…')).not.toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);
      await page.screenshot({ path: '.local/parity/' + id + '-' + width + '.png' });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.getByRole('button', { name: 'Quay lại' }).click();
      await page.getByRole('button', { name: 'THOÁT', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Sân chơi học tập' })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Quay lại' }).click();
  }
  expect(errors).toEqual([]);
});
