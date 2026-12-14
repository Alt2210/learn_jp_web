import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import { initialSchool } from '@learnjp/shared';
test.use({ hasTouch: true });
test('campus renders at desktop and phone sizes', async ({ page }) => {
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
  await page.route('**/api/ranked', (r) =>
    r.fulfill({ json: { elo: 1000, serverTime: Date.now(), searching: false, match: null } }),
  );
  await page.route(/\/api\/ranked\/leaderboard\?/, (r) => {
    const pageNumber = Number(new URL(r.request().url()).searchParams.get('page'));
    return r.fulfill({
      json: {
        entries:
          pageNumber === 1
            ? [{ position: 1, name: 'Trường Aoi', elo: 1500, isYou: false, played: true }]
            : [{ position: 33, name: 'Học viện Sakura', elo: 1000, isYou: true, played: false }],
        you: { position: 33, elo: 1000 },
        page: pageNumber,
        totalPages: 2,
        totalPlayers: 35,
      },
    });
  });
  await fs.mkdir('.local/qa', { recursive: true });
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1366, 900],
    [740, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.f-world-canvas canvas')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    await page.screenshot({ path: '.local/qa/fixture-' + width + '.png' });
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
          { x: 120, y: 600, id: 1 },
          { x: 270, y: 600, id: 2 },
        ],
      });
      await page.waitForTimeout(40);
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [
          { x: 70, y: 600, id: 1 },
          { x: 320, y: 600, id: 2 },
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
    if (width <= 390) {
      const zoomOut = page.getByTitle('Thu nhỏ', { exact: true });
      for (let i = 0; i < 8; i++) await zoomOut.tap();
      const plotAnchors = await page.locator('.f-plot-label').evaluateAll((labels) =>
        labels.map((label) => {
          const { left, width, top } = label.getBoundingClientRect();
          return { x: left + width / 2, y: top };
        }),
      );
      expect(plotAnchors).toHaveLength(6);
      const left = Math.min(...plotAnchors.map(({ x }) => x));
      const right = Math.max(...plotAnchors.map(({ x }) => x));
      expect(left).toBeGreaterThan(0);
      expect(right).toBeLessThan(width);
      expect((right + left) / 2).toBeCloseTo(width / 2, 0);
      expect(right - left).toBeGreaterThan(width / 2);
      expect(plotAnchors.every(({ y }) => y > 0 && y < height)).toBe(true);
      await expect(page.locator('.f-plot-label').first()).toBeHidden();
      await page.screenshot({ path: '.local/qa/campus-overview-' + width + '.png' });
    }
    const ranked = page.getByRole('button', { name: 'Đấu xếp hạng', exact: true });
    await expect(ranked.getByText('Đấu xếp hạng', { exact: true })).toBeVisible();
    const icon = ranked.locator('img');
    await expect(icon).toHaveAttribute('src', '/assets/art/ranking/rank.png');
    await expect
      .poll(() => icon.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    const bounds = await ranked.boundingBox();
    expect(bounds).not.toBeNull();
    const dock = await page.locator('.f-dock').boundingBox();
    expect(bounds!.width).toBe(dock!.height);
    expect(bounds!.height).toBe(dock!.height);
    expect(width - (bounds!.x + bounds!.width)).toBe(12);
    expect(height - (bounds!.y + bounds!.height)).toBe(12);
    expect(bounds!.y).toBe(dock!.y);
    expect(bounds!.x).toBeGreaterThan(dock!.x + dock!.width);
    if (width >= 600) expect(dock!.x + dock!.width / 2).toBe(width / 2);
    const objective = await page.locator('.f-objective').boundingBox();
    expect(objective!.y + objective!.height).toBeLessThan(bounds!.y);
    await ranked.click();
    await expect(page.getByRole('heading', { name: 'Đấu xếp hạng' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tìm trận', exact: true })).toBeVisible();
    if (width === 390) {
      await page.getByRole('button', { name: 'Luật chơi' }).click();
      const rules = page.getByRole('dialog', { name: 'Luật đấu xếp hạng' });
      await expect(rules).toContainText('khóa trả lời trong 3 giây');
      await expect(rules.getByText('Thách Đấu')).toBeVisible();
      await rules.getByRole('button', { name: 'Đóng' }).click();
      await page.getByRole('button', { name: 'Bảng xếp hạng' }).click();
      const board = page.getByRole('dialog', { name: 'Bảng xếp hạng' });
      await expect(board).toContainText('#33 · 1000 Elo');
      await expect(board.getByRole('table')).toContainText('Trường Aoi');
      await expect(board.getByRole('table')).toContainText('Bạch Kim');
      await expect(board.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
      await board.getByRole('button', { name: 'Trang sau' }).click();
      await expect(board.getByRole('status')).toHaveText('Trang 2/2');
      await expect(board.getByRole('table')).toContainText('Chưa đấu');
      await expect(board.getByRole('table')).not.toContainText('Trường Aoi');
      await expect(board.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
      await board.getByRole('button', { name: 'Trang trước' }).click();
      await expect(board.getByRole('table')).toContainText('Trường Aoi');
      await board.getByRole('button', { name: 'Đóng' }).click();
    }
  }
});
test('Learning flow: register, campus, sequential lesson, immediate study, mobile games', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await fs.mkdir('.local/qa', { recursive: true });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'JP School', exact: true })).toBeVisible();
  await page.screenshot({ path: '.local/qa/login-1366.png' });
  await page.getByRole('button', { name: 'Chưa có tài khoản? TẠO MỚI' }).click();
  await page.getByLabel('Tên hiệu trưởng').fill('Trinh');
  await page.getByLabel('Tên ngôi trường của bạn').fill('Sakura');
  await page.getByLabel('Email', { exact: true }).fill('journey-' + Date.now() + '@example.test');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Nhận nhiệm vụ hiệu trưởng' }).click();
  await page.getByRole('button', { name: 'Bắt đầu câu chuyện' }).click();
  await expect(page.locator('.f-world-canvas canvas')).toBeVisible();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: '.local/qa/campus-1366.png' });
  await page.getByRole('button', { name: 'Bài học', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hành trình học tập' })).toBeVisible();
  await page.screenshot({ path: '.local/qa/learning-1366.png' });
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
  await page.screenshot({ path: '.local/qa/campus-390.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Minigame', exact: true }).click();
  await page.screenshot({ path: '.local/qa/minigames-390.png' });
  await page.getByRole('button', { name: /Giờ Trực Nhật/ }).click();
  await page.getByRole('button', { name: 'MÀN 1: DỄ', exact: true }).click();
  await expect(page.locator('.f-word-pool .f-word').first()).toBeVisible();
  await page.screenshot({ path: '.local/qa/arrange-390.png' });
  await page.getByRole('button', { name: 'Quay lại' }).click();
  await expect(page.getByRole('dialog', { name: 'TẠM DỪNG' })).toBeVisible();
  await page.getByRole('button', { name: 'THOÁT', exact: true }).click();
  expect(errors).toEqual([]);
});
