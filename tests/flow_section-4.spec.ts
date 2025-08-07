import { test, expect, Page } from '@playwright/test';
import { flowLabelText } from '@flow-label/flowLabel-section';
import { flowDataText } from '@flow-data/flowData-section';
import fs from 'fs';

// 4. 💳 ชำระค่าบริการ
//  • ระบบส่งข้อมูลไปหน้า “ชำระเงิน”
//  • พนักงานหน้าเคาน์เตอร์เลือกชื่อคนไข้ → ตรวจสอบรายการบริการ
//  • ระบบคิดเงินรวมทั้งหมด
//  • ชำระเงิน (เงินสด/โอน/บัตร)

test('Flow Section 4', async ({ page }) => {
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

  const locators = page.locator('div[title]');
  const count = await locators.count();
  for (let i = 0; i < count; i++) {
    const title = await locators.nth(i).getAttribute('title');
    if (title && (title.includes(name) || title.includes(hn))) {
      await Promise.all([
        page.waitForURL(/\/payment\/create$/),
        locators.nth(i).click()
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
      await page.locator('button.btn-close').click();
      break;
    }
  }
  await page.waitForTimeout(1000);

  await page.getByRole('button', { name: flowLabelText.paymentsMenu.paymentButton }).click();
  await page.waitForTimeout(1000);

  // 🔽 รอ modal/ตัวเลือกแสดง
  await page.waitForSelector(`[aria-label="${flowDataText.payments.typePayment}"]`);
  // 🔽 คลิกที่ตัวเลือก "เงินสด"
  await page.locator(`[aria-label="${flowDataText.payments.typePayment}"]`).click();
  await page.waitForTimeout(1000);

  // 🔽 รอให้ปุ่ม “ชำระเงิน” ตัวที่สองแสดงขึ้น
  await page.waitForSelector(`button:has-text("${flowLabelText.paymentsMenu.paymentButton}")`);
  // 🔽 คลิกปุ่ม “ชำระเงิน” อีกครั้ง (รอบสุดท้าย)
  await page.locator(`button:has-text("${flowLabelText.paymentsMenu.paymentButton}")`).last().click();

  // (อาจมี) ปุ่ม "ตกลง"
  const confirmButton = page.locator(`button:has-text("${flowLabelText.paymentsMenu.submitButton}")`);
  try {
    await confirmButton.waitFor({ timeout: 2000 });
    if (await confirmButton.isVisible()) {
      await Promise.all([
        page.waitForURL(/\/payment$/),
        confirmButton.click()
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
    }
  } catch {
    console.log('✅ ปุ่ม "ตกลง" ไม่แสดง จึงไม่ต้องคลิก');
  }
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

