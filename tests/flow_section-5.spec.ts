import { test, expect, Page } from '@playwright/test';
import { flowLabelText } from '@flow-label/flowLabel-section';
import { flowDataText } from '@flow-data/flowData-section';
import fs from 'fs';

// 5. 🧾 ออกใบเสร็จและส่งให้คนไข้
//  • หลังชำระเงิน → ระบบออกใบเสร็จ
//  • พนักงานกด “พิมพ์ใบเสร็จ” และ “พิมพ์ใบนัด” ถ้ามี
//  • ส่งใบเสร็จให้คนไข้จบกระบวนการ

test('Flow Section 5', async ({ page }) => {
  const failedRequests: { url: string; error: string }[] = [];
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const flowErrors: string[] = [];

  // ✅ ดัก request ที่ล้ม (DNS, timeout)
  page.on('requestfailed', request => {
    const url = request.url();
    const error = request.failure()?.errorText || 'Unknown error';
    failedRequests.push({ url, error });
  });

  // ✅ ดัก response ที่ไม่ใช่ 2xx
  page.on('response', async (response) => {
    if (!response.ok()) {
      const url = response.url();
      const status = response.status();
      const error = `Response status: ${status}`;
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
    console.warn('⚠️ waitForLoadState failed:', error);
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

  const financeMenuButton = page.locator(`.flex-name:has-text("${flowLabelText.sideBarMenuButton.financeMenu}") [role="button"]`);
  await expect(financeMenuButton).toBeVisible();
  await financeMenuButton.click();
  await page.waitForTimeout(1000);

  await Promise.all([
    page.waitForURL(/\/payment$/),
    page.locator(`.item-second-list >> text=/^${flowLabelText.sideBarSubMenuButton.payableAmountSubMenu}$/`).click(),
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

  const name = `${flowDataText.register.firstname} ${flowDataText.register.lastname}`;
  const hn = flowDataText.treatments.patientCardByHN;

  const rows = page.locator('tr.MuiTableRow-root');
  const rowCount = await rows.count();

  for (let i = 0; i < rowCount; i++) {
    const row = rows.nth(i);
    const rowText = await row.innerText();

    // เช็คว่าแถวนี้มีชื่อและรหัสผู้ป่วยครบทั้งคู่
    if (rowText.includes(name) && rowText.includes(hn)) {
      await Promise.all([
        page.waitForURL(/\/payment-detail$/),
        row.click(),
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
      break;
    }
  }
  await page.waitForTimeout(1000);

  // 🔽 คลิกปุ่ม “พิมพ์ใบเสร็จ” ภายในแถวที่ตรงกับชื่อและ HN
  const printButton = page.locator('button:has-text("พิมพ์ใบเสร็จ")');
  await printButton.click();

  // 🔽 รอให้ dropdown ปรากฏ
  const receiptOption = page.getByRole('button', { name: 'ใบเสร็จ A5', exact: true });
  await receiptOption.waitFor({ timeout: 2000 });
  await receiptOption.click();
  await page.waitForTimeout(5000);

  // ✅ เขียน log หลังจบ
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

