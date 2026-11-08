import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import { initialSchool } from '@learnjp/shared';
test.use({ hasTouch: true });
test('same Flutter campus fixture at desktop and phone sizes', async ({ page }) => {
  const school = initialSchool('visual', 'visual', {
    principalName: 'Hiệu trưởng',
    schoolName: 'Học viện Sakura',
    entryLevel: 'new',
    dailyGoal: 10,
  });
  school.gold = 1000;
  school.wood = 1000;
  school.storyIntroduced = true;
  school.plots = [4, 5, 7];
  school.placements.push(
    { id: 'fac_2', kind: 'fac_2', x: 18, y: 10, rotated: false },
    { id: 'fac_3', kind: 'fac_3', x: 10, y: 18, rotated: false },
  );
  await page.route('**/api/auth/me', (r) =>
    r.fulfill({
      json: {
        user: { id: 'visual', email: 'visual@example.test', role: 'player' },
        csrf: 'visual',
      },
    }),
  );
  await page.route('**/api/school', (r) => r.fulfill({ json: school }));
  await fs.mkdir('.local/parity', { recursive: true });
  for (const [width, height] of [
    [390, 844],
    [1366, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.f-world-canvas canvas')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    await page.screenshot({ path: '.local/parity/fixture-' + width + '.png' });
    expect(
      await page
        .locator('.f-world-canvas canvas')
        .evaluate((e) => ({ width: e.clientWidth, height: e.clientHeight })),
    ).toEqual({ width, height });
    if (width === 390) {
      const canvas = page.locator('.f-world-canvas canvas');
      const before = await canvas.evaluate((e: HTMLCanvasElement) => e.toDataURL());
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [
          { x: 120, y: 450, id: 1 },
          { x: 270, y: 450, id: 2 },
        ],
      });
      await page.waitForTimeout(40);
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [
          { x: 70, y: 450, id: 1 },
          { x: 320, y: 450, id: 2 },
        ],
      });
      await page.waitForTimeout(40);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect
        .poll(() =>
          canvas.evaluate((e: HTMLCanvasElement, previous) => e.toDataURL() !== previous, before),
        )
        .toBe(true);
      await cdp.detach();
    }
  }
});
test('Flutter flow: register, campus, sequential lesson, immediate study, mobile games', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await fs.mkdir('.local/parity', { recursive: true });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'JP School', exact: true })).toBeVisible();
  await page.screenshot({ path: '.local/parity/login-1366.png' });
  await page.getByRole('button', { name: 'Chưa có tài khoản? TẠO MỚI' }).click();
  await page.getByLabel('Tên hiệu trưởng').fill('Trinh');
  await page.getByLabel('Tên ngôi trường của bạn').fill('Sakura');
  await page.getByLabel('Email', { exact: true }).fill('parity-' + Date.now() + '@example.test');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Nhận nhiệm vụ hiệu trưởng' }).click();
  await page.getByRole('button', { name: 'Bắt đầu câu chuyện' }).click();
  await expect(page.locator('.f-world-canvas canvas')).toBeVisible();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: '.local/parity/campus-1366.png' });
  await page.getByRole('button', { name: 'Bài học', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hành trình học tập' })).toBeVisible();
  await page.screenshot({ path: '.local/parity/learning-1366.png' });
  await page.getByRole('button', { name: /JLPT N5 Từ bảng/ }).click();
  await expect(page.locator('.f-lesson-node').nth(1)).toBeDisabled();
  await page.locator('.f-lesson-node').first().click();
  await page.getByRole('button', { name: 'BẮT ĐẦU LUYỆN TẬP' }).click();
  for (const name of ['i', 'か', 'o', 'ko']) {
    await page
      .locator('.f-answer')
      .filter({ has: page.locator('b', { hasText: new RegExp('^' + name + '$') }) })
      .click();
    await page.getByRole('button', { name: /CÂU TIẾP THEO|XEM KẾT QUẢ/ }).click();
  }
  await expect(page.getByRole('heading', { name: 'Hoàn thành bài học!' })).toBeVisible();
  await page.getByRole('button', { name: 'HOÀN TẤT BÀI HỌC' }).click();
  await expect(page.locator('.f-lesson-node').nth(1)).toBeEnabled();
  await page.getByRole('button', { name: 'Quay lại' }).click();
  await page.getByRole('button', { name: 'Quay lại' }).click();
  await page.route('**/api/auth/me', (r) =>
    r.fulfill({ status: 503, json: { message: 'Temporary local QA outage' } }),
  );
  await page.reload();
  await expect(page.locator('.f-resource').first()).toContainText('150');
  await page.unroute('**/api/auth/me');
  await page.reload();
  await expect(page.locator('.f-daily')).toContainText('4/10');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: '.local/parity/campus-390.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Minigame', exact: true }).click();
  await page.screenshot({ path: '.local/parity/minigames-390.png' });
  await page.getByRole('button', { name: /Giờ Trực Nhật/ }).click();
  await page.getByRole('button', { name: 'MÀN 1: DỄ', exact: true }).click();
  await expect(page.locator('.f-word-pool .f-word').first()).toBeVisible();
  await page.screenshot({ path: '.local/parity/arrange-390.png' });
  await page.getByRole('button', { name: 'Quay lại' }).click();
  await expect(page.getByRole('dialog', { name: 'TẠM DỪNG' })).toBeVisible();
  await page.getByRole('button', { name: 'THOÁT', exact: true }).click();
  expect(errors).toEqual([]);
});
