import { test, expect } from '@playwright/test';
import { flowLabelText } from '../FlowLabel/flowLabel-section';
import { flowDataText } from '../FlowData/flowData-section';
import fs from 'fs';

// 2. 👤 เลือกคนไข้เข้าห้องตรวจ
//  • หลังสร้างเสร็จ → กด “ส่งเข้าห้องตรวจ”
//  • ระบบจะย้ายเคสคนไข้เข้าสู่คิวของคุณหมอในห้องตรวจ

test('Flow Section 2', async ({ page }) => {
  const failedRequests: { url: string; error: string }[] = [];
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const flowErrors: string[] = [];

  // ✅ ดักจับ request ที่ล้ม
  page.on('requestfailed', request => {
    const url = request.url();
    const error = request.failure()?.errorText || 'Unknown error';

    if (url.includes('/api/cliniter-last-version')) {
      console.warn(`⚠️ Failed request to ${url}: ${error}`);
      failedRequests.push({ url, error });
    }
  });

  // ✅ เริ่ม flow ปกติ
  await page.goto('https://uat.cliniterdental3.com/login');
  await page.getByLabel(flowLabelText.login.usernameLabel).fill(flowDataText.login.username);
  await page.getByLabel(flowLabelText.login.passwordLabel).fill(flowDataText.login.password);

  await Promise.all([
    page.waitForURL(/\/pick$/),
    page.getByRole('button', { name: flowLabelText.login.loginButton }).click(),
  ]);
  try {
    await page.waitForLoadState('networkidle');
  } catch (error) {
    if (error instanceof Error) {
      console.warn('⚠️ waitForLoadState failed:', error.message);
    } else {
      console.warn('⚠️ waitForLoadState failed with unknown error:', error);
    }
  }
  await page.waitForTimeout(1000);

  const branch1 = page.getByText(flowLabelText.clinicSelection.menuService1, { exact: true });
  await expect(branch1).toBeVisible();
  await branch1.click();
  await page.waitForTimeout(1000);

  const counter = page.getByText(flowLabelText.clinicSelection.menuService2, { exact: true });
  await expect(counter).toBeVisible();
  await counter.click();
  await page.waitForTimeout(1000);

  await Promise.all([
    page.waitForURL(/\/welcome$/),
    page.getByRole('button', { name: flowLabelText.clinicSelection.enterServiceButton }).click(),
  ]);
  try {
    await page.waitForLoadState('networkidle');
  } catch (error) {
    if (error instanceof Error) {
      console.warn('⚠️ waitForLoadState failed:', error.message);
    } else {
      console.warn('⚠️ waitForLoadState failed with unknown error:', error);
    }
  }
  await page.waitForTimeout(1000);

  await Promise.all([
    page.waitForURL(/\/register$/),
    page.getByRole('link', { name: flowLabelText.register.pageLink }).click(),
  ]);
  try {
    await page.waitForLoadState('networkidle');
  } catch (error) {
    if (error instanceof Error) {
      console.warn('⚠️ waitForLoadState failed:', error.message);
    } else {
      console.warn('⚠️ waitForLoadState failed with unknown error:', error);
    }
  }
  await page.waitForTimeout(1000);

  // ระบุตำแหน่งของ input ด้วย ID
  const searchInput = page.locator('#searchPatient');
  await searchInput.click();
  await searchInput.fill(`${flowDataText.register.firstname} ${flowDataText.register.lastname}`);
  const dropdownOption = page.locator('.MuiAutocomplete-popper li');
  await expect(dropdownOption.first()).toBeVisible();
  await dropdownOption.first().click();
  try {
    await page.waitForLoadState('networkidle');
  } catch (error) {
    if (error instanceof Error) {
      console.warn('⚠️ waitForLoadState failed:', error.message);
    } else {
      console.warn('⚠️ waitForLoadState failed with unknown error:', error);
    }
  }
  await page.waitForTimeout(1000);

  await Promise.all([
    page.waitForURL(/\/register$/),
    page.getByRole('button', { name: flowLabelText.register.sendForExaminationButton }).click(),
  ]);
  try {
    await page.waitForLoadState('networkidle');
  } catch (error) {
    if (error instanceof Error) {
      console.warn('⚠️ waitForLoadState failed:', error.message);
    } else {
      console.warn('⚠️ waitForLoadState failed with unknown error:', error);
    }
  }
  await page.waitForTimeout(1000);

  const roomButton = page.locator(`[aria-label="${flowLabelText.clinicSelection.menuService3}"]`);
  await expect(roomButton).toBeVisible();
  await roomButton.click();
  await page.waitForTimeout(1000);

  const dialogSaveButton = page.getByRole('dialog').getByRole('button', {
    name: flowLabelText.register.saveButton,
    });
    await expect(dialogSaveButton).toBeVisible();
    await dialogSaveButton.click();

  try {
    await page.waitForLoadState('networkidle');
  } catch (error) {
    if (error instanceof Error) {
      console.warn('⚠️ waitForLoadState failed:', error.message);
    } else {
      console.warn('⚠️ waitForLoadState failed with unknown error:', error);
    }
  }
  await page.waitForTimeout(5000);


  // ✅ เขียน log error หลังจบ
  if (failedRequests.length > 0) {
    const logContent = failedRequests.map(r => `URL: ${r.url}\nError: ${r.error}\n`).join('\n---\n');
    fs.writeFileSync('network-errors.log', logContent, 'utf-8');
    console.log('📁 Logged network error to network-errors.log');

    const logDir = 'logs/network-errors';
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }

    const filename = `${logDir}/network-errors-${timestamp}.log`;
    fs.writeFileSync(filename, logContent, 'utf-8');
  }

  // ✅ เขียน log error หลังจบ
  if (flowErrors.length > 0) {
    const flowLog = flowErrors.join('\n');

    const logDir = 'logs/flow-errors';
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
    const flowFilename = `${logDir}/flow-errors-${timestamp}.log`;
    fs.writeFileSync(flowFilename, flowLog, 'utf-8');
    console.log(`📁 Logged flow errors to ${flowFilename}`);
  }
});
