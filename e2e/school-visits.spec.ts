import { test, expect, type Page } from '@playwright/test';

test('visit a school open by default on mobile and return to your own campus', async ({
  page,
  browser,
}) => {
  const prefix = 'Visit ' + Date.now();
  const schoolName = prefix + ' Sakura';
  const ownerContext = await browser.newContext();
  const ownerPage = await ownerContext.newPage();

  async function register(target: Page, suffix: string, name: string) {
    const response = await target.request.post('/api/auth/register', {
      data: {
        principalName: 'Aki',
        schoolName: name,
        entryLevel: 'new',
        dailyGoal: 10,
        email: prefix.replace(' ', '-') + '-' + suffix + '@example.test',
        password: 'secure-test-123',
      },
    });
    expect(response.status()).toBe(201);
    const auth = await response.json();
    expect(
      (
        await target.request.post('/api/school/story', {
          headers: { 'x-csrf-token': auth.csrf },
          data: {},
        })
      ).ok(),
    ).toBe(true);
  }

  try {
    await register(ownerPage, 'owner', schoolName);
    await register(page, 'guest', prefix + ' Guest');
    await ownerPage.goto('/');
    await ownerPage.locator('.f-identity').click();
    await ownerPage.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    const allowVisits = ownerPage.getByRole('checkbox', { name: 'Cho phép người khác ghé thăm' });
    await expect(allowVisits).toBeVisible();
    await expect(allowVisits).toBeChecked();
    await ownerPage.close();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.locator('.f-identity').click();
    await page.getByRole('button', { name: 'Ghé thăm trường' }).click();
    await page.getByRole('searchbox', { name: 'Tên trường' }).fill(prefix);
    await page.getByRole('button', { name: 'Tìm trường' }).click();
    const visitButton = page.getByRole('button', { name: 'Thăm ' + schoolName, exact: true });
    await visitButton.click();
    const campus = page.getByRole('region', { name: 'Khuôn viên trường đang ghé thăm' });
    await expect(campus.getByRole('heading', { name: schoolName })).toBeVisible();
    await expect(campus.locator('canvas')).toBeVisible();
    const facility = campus.getByText('Phòng học · 1', { exact: true });
    await expect(facility).toBeVisible();
    await expect(campus.getByRole('button', { name: /Phòng học|Xây dựng/ })).toHaveCount(0);
    await campus.locator('canvas').click({ position: { x: 195, y: 365 } });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const beforeZoom = await facility.boundingBox();
    await campus.getByRole('button', { name: 'Phóng to' }).click();
    await expect.poll(() => facility.boundingBox()).not.toEqual(beforeZoom);
    const beforeDrag = await facility.boundingBox();
    await page.mouse.move(170, 400);
    await page.mouse.down();
    await page.mouse.move(100, 440, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => facility.boundingBox()).not.toEqual(beforeDrag);
    await campus.getByRole('button', { name: 'Quay về danh sách trường' }).click();

    const returningOwner = await ownerContext.newPage();
    await returningOwner.goto('/');
    await returningOwner.locator('.f-identity').click();
    await returningOwner.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    const setting = returningOwner.getByRole('checkbox', { name: 'Cho phép người khác ghé thăm' });
    await expect(setting).toBeChecked();
    await setting.click();
    await expect(setting).not.toBeChecked();

    await visitButton.click();
    await expect(page.getByRole('alert')).toContainText('hiện không mở cửa đón khách');
    await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await page.getByRole('button', { name: 'Tìm trường' }).click();
    await expect(page.getByText('Không tìm thấy trường nào đang mở cửa.')).toBeVisible();
    await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(page.locator('.f-identity')).toContainText(prefix + ' Guest');
  } finally {
    await ownerContext.close();
  }
});
