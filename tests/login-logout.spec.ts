import { test, expect } from '@playwright/test';

test('login and logout', async ({ page }) => {
  await page.goto('https://uat.cliniterdental3.com/login');
  await page.getByLabel('ชื่อผู้ใช้งาน').fill('tae');
  await page.getByLabel('รหัสผ่าน').fill('Tae@2005');

  await Promise.all([
    page.waitForURL(/\/pick$/),
    page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click(),
  ]);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

});