import { expect, test, type Page } from '@playwright/test';

test('two players race through timed speed, reading and listening stages', async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  const opponentContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const opponent = await opponentContext.newPage();
  const stamp = Date.now();
  const leftName = 'Ranked Sakura ' + stamp;
  const rightName = 'Ranked Aoi ' + stamp;
  await page.setViewportSize({ width: 390, height: 844 });

  async function openRanked(target: Page, name: string, email: string) {
    const user = await target.request.post('/api/auth/register', {
      data: {
        email,
        password: 'ranked-test-123',
        principalName: 'Aki',
        schoolName: name,
        entryLevel: 'new',
        dailyGoal: 10,
      },
    });
    expect(user.status()).toBe(201);
    expect(
      (
        await target.request.post('/api/school/story', {
          headers: { 'x-csrf-token': (await user.json()).csrf },
          data: {},
        })
      ).ok(),
    ).toBe(true);
    await target.goto('/');
    await target.getByRole('button', { name: 'Đấu xếp hạng', exact: true }).click();
    await expect(target.getByText('1000 Elo')).toBeVisible();
    await expect(target.locator('.f-ranked-badge')).toHaveJSProperty('complete', true);
  }

  try {
    let reads = 0;
    let streams = 0;
    page.on('request', (req) => {
      const path = new URL(req.url()).pathname;
      if (path === '/api/ranked') reads++;
      if (path === '/api/ranked/events') streams++;
    });
    await Promise.all([
      openRanked(page, leftName, 'rank-a-' + stamp + '@example.test'),
      openRanked(opponent, rightName, 'rank-b-' + stamp + '@example.test'),
    ]);
    // Wait beyond the previous 1.3 second lobby poll.
    const initialReads = reads;
    await page.waitForTimeout(1800);
    expect(reads).toBe(initialReads);
    expect(streams).toBe(0);
    await page.getByRole('button', { name: 'Tìm trận', exact: true }).click();
    await expect(page.getByText('Đang tìm đối thủ có Elo gần bạn…')).toBeVisible();
    await page.getByRole('button', { name: 'Hủy tìm trận' }).click();
    await expect(page.getByRole('button', { name: 'Tìm trận', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Tìm trận', exact: true }).click();
    await opponent.getByRole('button', { name: 'Tìm trận', exact: true }).click();
    const intro = page.getByRole('region', { name: 'Đã tìm thấy trận' });
    await expect(intro).toContainText('Bắt đầu sau');
    await expect(intro).toContainText('1000 Elo');
    await expect(intro).toContainText(rightName);
    expect(streams).toBeGreaterThan(0);
    await expect(page.getByText(rightName)).toBeVisible();
    await expect(opponent.getByText(leftName)).toBeVisible();
    const firstQuestion = page.locator('.f-ranked-question h2');
    await expect(firstQuestion).toBeVisible({ timeout: 12_000 });
    await expect(opponent.locator('.f-ranked-question h2')).toHaveText(
      await firstQuestion.innerText(),
    );
    await expect(page.getByText('Câu 1 · Chọn nghĩa đúng')).toBeVisible();
    await expect(page.getByText('+10 điểm')).toBeVisible();
    await page.getByRole('button', { name: /Bỏ qua/ }).click();
    await expect(page.getByText(/Câu tiếp theo sau [1-3] giây/)).toBeVisible();
    await expect(page.locator('.f-ranked-options button')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Bỏ qua/ })).toHaveCount(0);
    await opponent.locator('.f-ranked-options button').first().click();
    await expect(opponent.getByText('Câu 2 · Gõ cách đọc bằng kana')).toBeVisible();
    await page.getByRole('textbox', { name: 'Cách đọc bằng kana' }).fill('かな');
    await page.getByRole('button', { name: 'Gửi đáp án' }).click();
    await expect(page.getByText('Chưa đúng', { exact: true })).toBeVisible();
    await expect(page.getByText('Câu 3 · Chọn nghĩa đúng')).toBeVisible();

    const summary = page.getByRole('region', { name: 'Điểm tạm thời' });
    await expect(summary).toContainText('Phần tiếp theo · Đọc hiểu', { timeout: 35_000 });
    await expect(summary.getByText(/điểm phần này/)).toHaveCount(2);
    await expect(opponent.getByRole('region', { name: 'Điểm tạm thời' })).toBeVisible();
    await expect(page.locator('.f-ranked-options button')).toHaveCount(0);
    await expect(page.getByText('Câu 1/2 · Đọc hiểu')).toBeVisible({ timeout: 8_000 });
    await expect(page.getByText('+50 điểm')).toBeVisible();
    await page.locator('.f-ranked-options button').first().click();
    await expect(page.getByText('Câu 2/2 · Đọc hiểu')).toBeVisible();
    await page.locator('.f-ranked-options button').first().click();
    await expect(page.getByText('Đã hoàn thành phần này. Đang chờ hết giờ…')).toBeVisible();
    await expect(summary).toContainText('Phần tiếp theo · Nghe hiểu', { timeout: 50_000 });

    for (const number of [1, 2]) {
      await expect(page.locator('.f-ranked-clock')).toContainText(
        'Nghe hiểu · Câu ' + number + '/2',
        { timeout: 50_000 },
      );
      await expect(page.getByText(/Đáp án mở sau/)).toBeVisible();
      await expect(page.locator('.f-ranked-options button')).toHaveCount(0);
      if (number === 1) {
        await expect
          .poll(async () => {
            const play = page.getByRole('button', { name: 'Phát âm thanh' });
            if (await play.isVisible()) await play.click();
            return page
              .locator('audio')
              .evaluate((element: HTMLAudioElement) => element.currentTime > 0 && !element.paused);
          })
          .toBe(true);
      }
      await expect(page.getByText('Câu ' + number + '/2 · Nghe hiểu')).toBeVisible({
        timeout: 17_000,
      });
      await expect(page.getByText('+20 điểm')).toBeVisible();
      await page.locator('.f-ranked-options button').first().click();
    }
    await expect(summary).toContainText('Sắp hiện kết quả chung cuộc', { timeout: 8_000 });
    await expect(page.getByRole('region', { name: 'Kết quả trận' })).toBeVisible({
      timeout: 8_000,
    });
    await expect(page.getByRole('button', { name: 'Quay lại sảnh', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Xem lại bài làm' }).click();
    await expect(page.getByRole('heading', { name: 'Xem lại bài làm' })).toBeVisible();
    const reviewed = page.getByRole('article');
    await expect(reviewed).toHaveCount(60);
    const kana = reviewed.filter({ hasText: 'Câu 2 · Cách đọc Kanji' });
    await expect(kana).toContainText('Sai');
    await expect(kana).toContainText('Đáp án đúng');
    await expect(reviewed.first()).toContainText('Chưa có đáp án của bạn');
    await expect(reviewed.first()).toContainText('Đáp án đúng');
    await expect(reviewed.getByText('Chưa có đáp án của bạn', { exact: true })).toHaveCount(55);
    await expect(reviewed.filter({ hasText: 'Nghe hiểu' })).toHaveCount(2);
    await page.getByRole('button', { name: 'Quay lại sảnh', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Tìm trận', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Kết quả trận' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Tiến bộ', exact: true }).click();
    await expect(page.getByRole('img', { name: /Biểu đồ Elo theo trận/ })).toBeVisible();
    const radar = page.getByRole('img', { name: 'Biểu đồ ngũ giác kỹ năng xếp hạng' });
    await expect(radar).toBeVisible();
    await expect(radar.locator('text').filter({ hasText: 'Chữ Hán' })).toContainText('0%');
    await page.getByText('Số câu đúng theo kỹ năng', { exact: true }).click();
    await expect(
      page.locator('.f-ranked-skill-list li').filter({ hasText: 'Từ vựng' }),
    ).toContainText('Chưa có dữ liệu');
    await expect(
      page.locator('.f-ranked-skill-list li').filter({ hasText: 'Nghe hiểu' }),
    ).toContainText('/2 đúng');
    await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await page.getByRole('button', { name: 'Lịch sử đấu' }).click();
    await expect(page.getByRole('heading', { name: 'Lịch sử đấu' })).toBeVisible();
    await expect(page.getByText(rightName, { exact: false })).toBeVisible();
    await expect(page.getByText('Kanji, từ vựng, ngữ pháp', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Xem lại đề' }).click();
    await expect(page.getByRole('article')).toHaveCount(60);
    await page.route('**/api/ranked/matches/*/explain', (route) =>
      route.fulfill({
        json: { text: 'Giải thích câu ' + (route.request().postDataJSON().index + 1) },
      }),
    );
    await reviewed.first().getByRole('button', { name: 'Giải thích chi tiết' }).click();
    await expect(reviewed.first()).toContainText('Giải thích câu 1');
    await page.reload();
    await page.getByRole('button', { name: 'Đấu xếp hạng', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Tìm trận', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Kết quả trận gần nhất' }).click();
    await expect(page.getByRole('region', { name: 'Kết quả trận' })).toBeVisible();
  } finally {
    await opponentContext.close();
  }
});
