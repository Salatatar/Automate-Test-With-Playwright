import { test, expect } from '@playwright/test';
import { flowLabelText } from '../FlowLabel/flowLabel-section';
import { flowDataText } from '../FlowData/flowData-section';
import fs from 'fs';

// 1. ✅ ลงทะเบียนผู้ป่วย (สร้างคนไข้ใหม่)
//  • หน้าจอ: “ลงทะเบียน” หรือ “ค้นหาคนไข้”
//  • เงื่อนไข: ยังไม่มีชื่อในระบบ → เลือก “สร้างคนไข้ใหม่”
//  • กรอกข้อมูลจำเป็น: ชื่อ, นามสกุล, เลขบัตรประชาชน, เบอร์โทร ฯลฯ
//  • บันทึกข้อมูล → คนไข้ถูกเพิ่มเข้าสู่ระบบ

test('Flow Section 1', async ({ page }) => {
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

  await Promise.all([
    page.waitForURL(/\/register$/),
    page.getByRole('button', { name: flowLabelText.register.addNewPatientButton }).click(),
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

  // Register New Patient
  // 1. คลิกที่ input เพื่อเปิด dropdown
  await page.click('#searchPrefixes');
  await page.waitForTimeout(1000);

  // 2. พิมพ์ข้อความที่ต้องการ
  await page.fill('#searchPrefixes', flowDataText.register.prefix);
  await page.waitForTimeout(1000);

  // 3. รอให้ dropdown ปรากฏ แล้วคลิกที่ตัวเลือกที่ตรงกับข้อความ
  await page.waitForSelector(`text=นาย`, { timeout: 2000 });
  await page.click(`text=${flowDataText.register.prefix}`);
  await page.waitForTimeout(1000);

  // 4. พิมพ์ชื่อ
  await page.fill('input[name="firstname"]', flowDataText.register.firstname);
  await page.waitForTimeout(1000);

  // 5. พิมพ์นามสกุล
  await page.fill('input[name="lastname"]', flowDataText.register.lastname);
  await page.waitForTimeout(1000);

  // 6. พิมพ์รหัสบัตรประชาชน
  if (flowDataText.register.idCard === 'ไม่ระบุ') {
    const container = page.locator('div.input-group-idCard');
    await container.locator('button:has-text("ไม่ระบุ")').click();
  } else {
    await page.fill('input[name="idCard"]', flowDataText.register.idCard);
  }
  await page.waitForTimeout(1000);

  // // 7. พิมพ์วันเกิด
  // if (flowDataText.register.dateOfBirth === 'ไม่ระบุ') {
  //   await page.locator('div.input-group-date').locator('button:has-text("ไม่ระบุ")').click();
  // } else {
  //   await page.fill('input[name="dateOfBirth"]', flowDataText.register.dateOfBirth);
  // }
  const dob = flowDataText.register.dateOfBirth;
  if (dob === "ไม่ระบุ") {
    await page.locator('div.input-group-date').locator('button:has-text("ไม่ระบุ")').click();
  } else {
    const [day, month, year] = dob.split('-');
    const thaiMonthNames = [
      "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
      "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
    ];
    const monthName = thaiMonthNames[parseInt(month) - 1];
    const dayStr = day.padStart(2, '0');

    // เปิดปฏิทิน
    await page.locator('div.input-group-date button.btn-calendar-picker').click();
    await page.waitForTimeout(1000);

    // คลิกปี
    await page.locator('div.rmdp-header-values span').nth(1).click();
    await page.waitForTimeout(1000);

    while (!(await page.locator(`div.rmdp-year-picker span:text("${year}")`).isVisible())) {
      await page.locator('button.rmdp-arrow-container.rmdp-left').click();
      await page.waitForTimeout(200);
    }
    await page.locator(`div.rmdp-year-picker span:text("${year}")`).click();
    await page.waitForTimeout(1000);

    // คลิกเดือน
    await page.locator('div.rmdp-header-values span').nth(0).click();
    await page.waitForTimeout(1000);
    await page.locator(`div.rmdp-month-picker span:text("${monthName}")`).click();
    await page.waitForTimeout(1000);

    // คลิกวัน (ใช้ dayStr = '04')
    const dateSelector = `.rmdp-day[aria-label*="${monthName} ${dayStr} of ${year}"]`;
    await page.waitForSelector(dateSelector, { timeout: 3000 });
    await page.locator(dateSelector).click();
  }
  await page.waitForTimeout(1000);

  // 8. พิมพ์เบอร์โทรศัพท์
  await page.fill('input[name="phone"]', flowDataText.register.phone);
  await page.waitForTimeout(1000);

  // 9. กรอกข้อมูลสุขภาพ
  await page.click('#disease');
  await page.fill('#disease', flowDataText.register.disease);
  await page.waitForSelector('.MuiAutocomplete-popper');
  await page.locator('.MuiAutocomplete-popper li', { hasText: flowDataText.register.disease }).first().click();
  await page.waitForTimeout(1000);

  await page.click('#medicine-use');
  await page.fill('#medicine-use', flowDataText.register.medicineUse);
  await page.waitForSelector('.MuiAutocomplete-popper');
  await page.locator('.MuiAutocomplete-popper li', { hasText: flowDataText.register.medicineUse }).first().click();
  await page.waitForTimeout(1000);

  await page.click('#be-allergic');
  await page.fill('#be-allergic', flowDataText.register.beAllergic);
  await page.waitForSelector('.MuiAutocomplete-popper');
  await page.locator('.MuiAutocomplete-popper li', { hasText: flowDataText.register.beAllergic }).first().click();
  await page.waitForTimeout(1000);

  // 12. บันทึก
  await Promise.all([
    page.waitForURL(/\/register$/),
    page.getByRole('button', { name: flowLabelText.register.saveNewPatientButton }).click(),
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
