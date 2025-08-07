import { test, expect, Page } from '@playwright/test';
import { flowLabelText } from '@flow-label/flowLabel-section';
import { flowDataText } from '@flow-data/flowData-section';
import fs from 'fs';

// 3. 🦷 คุณหมอเปิดการรักษาและคีย์บริการ
//  • เข้าหน้า “ห้องตรวจ”
//  • เลือกชื่อคนไข้จากคิว
//  • กรอกข้อมูลการตรวจ → เลือกรายการบริการ เช่น ขูดหินปูน, อุดฟัน ฯลฯ
//  • บันทึกข้อมูลการรักษา → ระบบส่งเคสไปยังขั้นตอนชำระเงิน

test('Flow Section 3', async ({ page }) => {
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

  const counter = page.getByText(flowLabelText.clinicSelection.menuService3, { exact: true });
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

  const dentistMenuButton = page.locator(`.flex-name:has-text("${flowLabelText.sideBarMenuButton.dentistMenu}") [role="button"]`);
  await expect(dentistMenuButton).toBeVisible();
  await dentistMenuButton.click();
  await page.waitForTimeout(1000);

  await Promise.all([
    page.waitForURL(/\/treatments\/queue$/),
    page.locator(`.item-second-list >> text=/^${flowLabelText.sideBarSubMenuButton.dentistSubMenu}$/`).click(),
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
        page.waitForURL(/\/treatments$/),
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
      break;
    }
  }

  const tooth = page.locator(`.div-teeth-${flowDataText.treatments.tooth}`);
  await tooth.click();
  await page.waitForTimeout(1000);

  const extractToothButton = page.getByRole('button', { name: flowLabelText.treatmentsMenu.extractToothButton });
  await extractToothButton.click();
  await page.waitForTimeout(1000);

  const searchInput = page.getByLabel('ค้นหา ประเภท / รหัส / บริการ');
  await searchInput.fill('ถอนฟัน');
  await searchInput.press('Enter');
  await page.waitForTimeout(1000);

  const treatmentRow = page.locator('tr', {
    has: page.locator('td', { hasText: flowDataText.treatments.serviceCode }),
  });
  const plusButton = treatmentRow.locator('button svg[data-testid="AddBoxIcon"]').locator('..');
  await plusButton.click();
  await page.waitForTimeout(1000);

  // 1. หาแถวที่มี service name ตรงกับ “123456 ถอนฟันผูก”
  const serviceRow = page.locator('tr.main-table-row', {
    has: page.locator(`button span`, {
      hasText: new RegExp(`^${flowDataText.treatments.serviceCode}\\b`)
    })
  });
  const detailRow = serviceRow.locator('xpath=following-sibling::tr[1]');
  const textArea = detailRow.locator('textarea').nth(0);
  await expect(textArea).toBeVisible();
  await textArea.fill('เทสกรอกข้อมูลเพิ่มเติม');
  await page.waitForTimeout(1000)

  async function fillAllDentistInputs(page: Page, value: string) {
    const dentistInputs = await page.locator('input#sl-dentist').all();

    for (const input of dentistInputs) {
      await input.click();
      await input.fill(value);
      await page.waitForSelector('li[role="option"]', { state: 'visible' });
      await page.locator('li[role="option"]', { hasText: value }).click();
    }
  }

  async function clickServiceButtonByType(
    page: Page,
    typeText: string,
    buttonText: string,
    buttonType: 'text' | 'icon' = 'text' // ค่า default เป็น 'text'
  ) {
    const row = page.locator('tr.main-table-row', { hasText: typeText });

    // ตรวจสอบว่า row มีอยู่หรือไม่
    if (await row.count() === 0) {
      console.log(`❗️ไม่พบแถวที่มีข้อความ: ${typeText} - ข้ามการคลิกปุ่ม`);
      return; // ข้ามออกจาก function
    }

    if (buttonType === 'text') {
      await row.getByRole('button', { name: buttonText }).click();
    } else if (buttonType === 'icon') {
      await row.locator(`button >> img[alt="${buttonText}"]`).click();
    }
  }

  // ใช้งาน
  await fillAllDentistInputs(page, 'Cliniter Official');
  await page.waitForTimeout(1000);

  await clickServiceButtonByType(page, 'ยาแก้ปวด', 'discard', 'icon');
  await page.waitForTimeout(1000);

  // กดปุ่ม "เสร็จสิ้นการรักษา"
  await page.getByRole('button', { name: /เสร็จสิ้นการรักษา/ }).click();
  await page.waitForTimeout(1000);

  // รอให้ modal เปิดขึ้น โดยจับจากปุ่ม "ยืนยัน" ที่อยู่ใน modal
  const confirmButton = page.getByRole('button', { name: 'ยืนยัน' });
  await expect(confirmButton).toBeVisible();

  // กดปุ่ม "ยืนยัน"
  await Promise.all([
    page.waitForURL(/\/treatments\/queue$/),
    confirmButton.click(),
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

