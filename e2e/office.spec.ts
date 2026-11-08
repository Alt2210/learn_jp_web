import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
test.use({ actionTimeout: 15000 });

test('journal, profile, settings, report and exam retain Flutter navigation', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const response = await page.request.post('/api/auth/register', {
    data: {
      principalName: 'Trinh',
      schoolName: 'Sakura QA',
      entryLevel: 'new',
      dailyGoal: 10,
      email: 'office-' + Date.now() + '@example.test',
      password: '123456',
    },
  });
  expect(response.ok()).toBe(true);
  const auth = await response.json();
  await page.request.post('/api/school/story', {
    headers: { 'x-csrf-token': auth.csrf },
    data: {},
  });
  await fs.mkdir('.local/parity', { recursive: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Nhiệm vụ', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sổ nhiệm vụ', exact: true })).toBeVisible();
  for (const tab of ['Dự án', 'Mở rộng', 'Trường']) {
    await page.locator('.f-journal nav').getByRole('button', { name: tab, exact: true }).click();
    await page.screenshot({ path: '.local/parity/journal-' + tab.length + '-390.png' });
  }
  await page.getByRole('button', { name: 'Đóng sổ', exact: true }).click();
  await page.locator('.f-identity').click();
  await page.getByRole('button', { name: 'Hồ sơ trường', exact: true }).click();
  await expect(page.getByLabel('Tên ngôi trường của bạn')).toHaveValue('Sakura QA');
  await page.getByLabel('Tên ngôi trường của bạn').fill('Sakura Updated');
  await page.screenshot({ path: '.local/parity/profile-390.png' });
  await page.getByRole('button', { name: 'Lưu hồ sơ trường', exact: true }).click();
  await expect(page.locator('.f-dock')).toBeVisible();
  await page.locator('.f-identity').click();
  await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  await page.getByLabel('Giọng đọc tiếng Nhật').uncheck();
  await page.screenshot({ path: '.local/parity/settings-390.png' });
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await page.getByRole('button', { name: 'Học vụ', exact: true }).click();
  for (const tab of ['NĂNG LỰC', 'LỊCH SỬ', 'ÔN TẬP', 'MỤC TIÊU']) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await page.screenshot({ path: '.local/parity/report-goals-390.png' });
  await page.getByRole('button', { name: 'LÀM BÀI THI THỬ JLPT N5', exact: true }).click();
  await expect(page.getByText('Câu 1/25', { exact: false })).toBeVisible();
  await page.getByRole('radio').nth(0).check();
  await page.getByRole('button', { name: 'Câu tiếp', exact: true }).click();
  await expect(page.getByText('Câu 2/25', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Câu trước', exact: true }).click();
  await expect(page.getByRole('radio').nth(0)).toBeChecked();
  await page.getByRole('radio').nth(1).check();
  await page.getByRole('button', { name: 'Câu tiếp', exact: true }).click();
  await page.getByRole('button', { name: 'Bỏ qua câu', exact: true }).click();
  await expect(page.getByText('Câu 2/25', { exact: false })).toBeVisible();
  await expect(page.getByRole('radio').first()).not.toBeChecked();
  await page.getByRole('button', { name: 'Câu tiếp', exact: true }).click();
  await expect(page.getByText('Câu 3/25', { exact: false })).toBeVisible();
  await page.screenshot({ path: '.local/parity/exam-390.png' });
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await page.getByRole('button', { name: 'LÀM BÀI THI THỬ JLPT N5', exact: true }).click();
  await expect(page.getByText('Câu 3/25', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Câu trước', exact: true }).click();
  await page.getByRole('button', { name: 'Câu trước', exact: true }).click();
  await expect(page.getByRole('radio').nth(1)).toBeChecked();
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await page.locator('.f-identity').click();
  await page.getByRole('button', { name: 'Gửi yêu cầu hỗ trợ', exact: true }).click();
  await page
    .getByRole('combobox', { name: 'Loại vấn đề', exact: true })
    .selectOption('Lỗi kỹ thuật');
  await page
    .getByLabel('Mô tả cụ thể', { exact: false })
    .fill('Local browser QA: attachment and inbox.');
  await page.locator('input[type=file]').setInputFiles({
    name: 'qa.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Local test attachment'),
  });
  await page.screenshot({ path: '.local/parity/support-390.png' });
  await page.getByRole('button', { name: 'GỬI YÊU CẦU', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã gửi yêu cầu hỗ trợ thành công.');
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await page.locator('.f-identity').click();
  await page.getByRole('button', { name: 'Hòm thư hỗ trợ', exact: true }).click();
  await page.getByRole('button', { name: /Lỗi kỹ thuật/ }).click();
  await expect(page.getByRole('link', { name: 'qa.txt' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await page.getByRole('button', { name: 'Xây dựng và trang trí', exact: true }).click();
  await page.getByRole('button', { name: /Bồn hoa/ }).click();
  await expect(page.locator('.f-placement-instruction')).toContainText('Chạm ô đất để chọn chỗ');
  await page.screenshot({ path: '.local/parity/placement-390.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Đổi hướng', exact: true }).click();
  await page.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(page.locator('.f-dock')).toBeVisible();
  expect(errors).toEqual([]);
});
