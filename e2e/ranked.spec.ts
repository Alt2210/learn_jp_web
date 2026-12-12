import { expect, test, type Page } from '@playwright/test';

test('two players race through rapid questions with individual skip penalties', async ({
  browser,
  page,
}) => {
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
    await target.locator('.f-identity').click();
    await target.getByRole('button', { name: 'Đấu xếp hạng' }).click();
    await expect(target.getByText('1000 Elo')).toBeVisible();
    await expect(target.locator('.f-ranked-badge')).toHaveJSProperty('complete', true);
  }

  try {
    await Promise.all([
      openRanked(page, leftName, 'rank-a-' + stamp + '@example.test'),
      openRanked(opponent, rightName, 'rank-b-' + stamp + '@example.test'),
    ]);
    await page.getByRole('button', { name: 'Tìm trận', exact: true }).click();
    await expect(page.getByText('Đang tìm đối thủ có Elo gần bạn…')).toBeVisible();
    await page.getByRole('button', { name: 'Hủy tìm trận' }).click();
    await expect(page.getByRole('button', { name: 'Tìm trận', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Tìm trận', exact: true }).click();
    await opponent.getByRole('button', { name: 'Tìm trận', exact: true }).click();
    await expect(page.getByText(rightName)).toBeVisible();
    await expect(opponent.getByText(leftName)).toBeVisible();
    const firstQuestion = page.locator('.f-ranked-question h2');
    await expect(firstQuestion).toBeVisible({ timeout: 12_000 });
    await expect(opponent.locator('.f-ranked-question h2')).toHaveText(
      await firstQuestion.innerText(),
    );
    await expect(page.getByText('Câu 1/60 · Chọn nghĩa đúng')).toBeVisible();
    await expect(page.getByText('+1 điểm')).toBeVisible();
    await page.getByRole('button', { name: /Bỏ qua/ }).click();
    await expect(page.getByText(/Câu tiếp theo sau [1-3] giây/)).toBeVisible();
    await expect(page.locator('.f-ranked-options button')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Bỏ qua/ })).toHaveCount(0);
    await opponent.locator('.f-ranked-options button').first().click();
    await expect(opponent.getByText('Câu 2/60 · Chọn nghĩa đúng')).toBeVisible();

    for (let number = 2; number <= 12; number++) {
      await expect(page.getByText(new RegExp('Câu ' + number + '/60'))).toBeVisible();
      if (number === 4 || number === 8) {
        const input = page.getByRole('textbox', { name: 'Cách đọc bằng kana' });
        await input.fill('かな');
        await page.getByRole('button', { name: 'Gửi đáp án' }).click();
        continue;
      }
      if (number === 10) {
        for (let i = 0; i < 4; i++) {
          await page
            .locator('.f-ranked-tokens[aria-label="Các cụm từ"] button:not([disabled])')
            .first()
            .click();
        }
        await page.getByRole('button', { name: 'Gửi đáp án' }).click();
        continue;
      }
      if (number === 6) {
        await expect(page.getByText('Câu 6/60 · Đọc hiểu')).toBeVisible();
        await expect(page.getByText('+2 điểm')).toBeVisible();
      }
      if (number === 12) {
        await expect(page.getByText('Câu 12/60 · Nghe hiểu')).toBeVisible();
        await expect(page.getByText('+2 điểm')).toBeVisible();
        await page.getByRole('button', { name: 'Phát đoạn nghe' }).click();
        await expect
          .poll(() =>
            page.locator('audio').evaluate((element: HTMLAudioElement) => element.currentTime),
          )
          .toBeGreaterThan(0);
      }
      await page.locator('.f-ranked-options button').first().click();
    }
    await expect(page.getByText('Câu 13/60 · Chọn nghĩa đúng')).toBeVisible();
  } finally {
    await opponentContext.close();
  }
});
