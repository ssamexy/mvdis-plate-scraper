const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

/**
 * Returns the local Chrome/Chromium executable path based on the current OS.
 * Users can override by setting the CHROME_PATH environment variable.
 */
function getChromeExecutable() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  switch (process.platform) {
    case 'win32':
      return 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    case 'darwin':
      return '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    default: // linux
      return '/usr/bin/google-chrome';
  }
}

const RESULTS_FILE = path.join(__dirname, 'results.json');
const STATIONS_FILE = path.join(__dirname, 'queryable_stations.json');
const CONFIG_FILE = path.join(__dirname, 'config.json');
const CAPTCHA_PNG = path.join(__dirname, 'captcha.png');
const CAPTCHA_TXT = path.join(__dirname, 'captcha.txt');

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function dismissAcceptDialog(page) {
  try {
    const acceptBtn = page.locator('#btnConfirmYes').filter({ visible: true });
    if (await acceptBtn.count() > 0) {
      console.log('Accept button (#btnConfirmYes) is visible, clicking it...');
      await acceptBtn.first().click();
      await page.waitForTimeout(1000);
      return true;
    }
  } catch (e) {
    console.log('Error checking/clicking Accept button:', e.message);
  }
  return false;
}

// Load default configuration
let config = {
  queryTerms: ['*316*', '*777*'],
  carType: 'C',
  energyType: 'C',
  plateType: '1',
  queryType: '2',
  regionsFilter: [],
  stationsFilter: []
};

if (fs.existsSync(CONFIG_FILE)) {
  try {
    config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  } catch (e) {
    console.error('Error parsing config.json, using defaults:', e);
  }
}

// Load existing results
function loadResults() {
  if (fs.existsSync(RESULTS_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'));
    } catch (e) {
      console.error('Error parsing results.json, starting fresh:', e);
      return [];
    }
  }
  return [];
}

// Save results
function saveResults(results) {
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2), 'utf8');
}

async function run() {
  // Load stations
  if (!fs.existsSync(STATIONS_FILE)) {
    console.error('Error: queryable_stations.json not found. Run collect_stations.js first.');
    process.exit(1);
  }
  let stations = JSON.parse(fs.readFileSync(STATIONS_FILE, 'utf8'));

  // Filter stations based on config
  if (config.regionsFilter && config.regionsFilter.length > 0) {
    stations = stations.filter(s => config.regionsFilter.includes(s.regionText));
  }
  if (config.stationsFilter && config.stationsFilter.length > 0) {
    stations = stations.filter(s => config.stationsFilter.includes(s.stationText));
  }

  const results = loadResults();
  const queryTerms = config.queryTerms;

  console.log(`Loaded ${stations.length} stations. Total tasks to check: ${stations.length * queryTerms.length}`);

  const browser = await chromium.launch({
    executablePath: getChromeExecutable(),
    headless: false
  });
  const page = await browser.newPage();

  let dialogMsg = null;
  page.on('dialog', async dialog => {
    dialogMsg = dialog.message();
    console.log(`[DIALOG] ${dialogMsg}`);
    await dialog.dismiss();
  });

  try {
    console.log('Navigating to MV DIS...');
    await page.goto('https://www.mvdis.gov.tw/m3-emv-plate/webpickno/queryPickNo', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);

    // Initial Accept
    await dismissAcceptDialog(page);

    for (let i = 0; i < stations.length; i++) {
      const station = stations[i];

      for (const term of queryTerms) {
        // Check if already processed
        const alreadyDone = results.find(r => 
          r.regionText === station.regionText && 
          r.stationText === station.stationText && 
          r.queryTerm === term
        );

        if (alreadyDone) {
          console.log(`[SKIP] Already processed: ${station.regionText} - ${station.stationText} for ${term}`);
          continue;
        }

        console.log(`\n========================================`);
        console.log(`[START] Station (${i+1}/${stations.length}): ${station.regionText} - ${station.stationText}`);
        console.log(`[QUERY] Term: ${term}`);
        console.log(`========================================`);

        let querySuccess = false;
        let matchedPlates = [];

        while (!querySuccess) {
          // Fill Form
          console.log('Filling form fields...');
          await dismissAcceptDialog(page);
          
          // Clear and select Region
          await page.evaluate(() => {
            const sel = document.querySelector('#selStationCode');
            if (sel) sel.innerHTML = '<option value="0">請選擇</option>';
            const win = document.querySelector('#selWindowNo');
            if (win) win.innerHTML = '<option value="0">請選擇</option>';
            const plate = document.querySelector('#selPlateType');
            if (plate) plate.innerHTML = '<option value="0">請選擇</option>';
          });
          await page.selectOption('#selDeptCode', station.regionValue);
          await page.waitForFunction(() => document.querySelector('#selStationCode').options.length > 1);

          // Clear and select Station
          await page.evaluate(() => {
            const win = document.querySelector('#selWindowNo');
            if (win) win.innerHTML = '<option value="0">請選擇</option>';
            const plate = document.querySelector('#selPlateType');
            if (plate) plate.innerHTML = '<option value="0">請選擇</option>';
          });
          await page.selectOption('#selStationCode', station.stationValue);
          await page.waitForFunction(() => document.querySelector('#selWindowNo').options.length > 1);

          // Select Window No
          await page.selectOption('#selWindowNo', station.windowValue);
          await page.waitForTimeout(300);

          // Select Car Type
          await page.selectOption('#selCarType', config.carType);
          await page.waitForTimeout(300);

          // Clear and select Energy Type
          await page.evaluate(() => {
            const plate = document.querySelector('#selPlateType');
            if (plate) plate.innerHTML = '<option value="0">請選擇</option>';
          });
          await page.selectOption('#selEnergyType', config.energyType);
          await page.waitForFunction(() => document.querySelector('#selPlateType').options.length > 1);

          // Select Plate Type
          await page.selectOption('#selPlateType', config.plateType);
          await page.waitForTimeout(300);

          // Check Query Type radio button
          await page.check(`input[name="queryType"][value="${config.queryType}"]`);

          // Fill search number
          await page.fill('#queryNo', term);

          // Captcha screenshot
          dialogMsg = null;
          console.log('Capturing captcha...');
          const captchaImg = page.locator('img#pickimg');
          await captchaImg.waitFor({ state: 'visible' });
          await captchaImg.screenshot({ path: CAPTCHA_PNG });

          // Clear old captcha.txt
          if (fs.existsSync(CAPTCHA_TXT)) {
            fs.unlinkSync(CAPTCHA_TXT);
          }

          console.log(`\n[CAPTCHA_REQUIRED] Station: ${station.stationText} | Term: ${term}`);
          console.log(`Please view captcha.png and write code to captcha.txt\n`);

          // Wait for user/AI response and ensure it's not empty (prevents race conditions)
          let captchaText = '';
          while (true) {
            if (fs.existsSync(CAPTCHA_TXT)) {
              captchaText = fs.readFileSync(CAPTCHA_TXT, 'utf8').trim();
              if (captchaText !== '') {
                break;
              }
            }
            await sleep(500);
          }
          console.log(`Read captcha: "${captchaText}"`);

          // Input captcha and click submit
          await page.fill('#validateStr', captchaText);
          await page.waitForTimeout(200);
          await page.click('a.std_btn:has-text("確定")');

          // Active polling wait for transition (up to 15 seconds)
          console.log('Waiting for query results to load...');
          let transitionSuccess = false;
          let isNoData = false;
          for (let attempt = 0; attempt < 30; attempt++) {
            await page.waitForTimeout(500);
            if (dialogMsg) {
              console.log('Dialog detected during wait.');
              break;
            }
            const pageText = await page.evaluate(() => document.body ? document.body.textContent : '');
            if (pageText.includes('查詢到的車牌總數')) {
              transitionSuccess = true;
              break;
            }
            if (pageText.includes('查無資料') || pageText.includes('尚無可供選號')) {
              transitionSuccess = true;
              isNoData = true;
              break;
            }
          }

          if (dialogMsg) {
            if (dialogMsg.includes('無符合資料')) {
              console.log('Query successful! No matching plates found (via dialog).');
              matchedPlates = [];
              querySuccess = true;
            } else {
              console.log(`Dialog error: "${dialogMsg}". Retrying this query...`);
              // Captcha error or other error, retry
            }
          } else if (transitionSuccess) {
            if (isNoData) {
              console.log('Query successful! No matching plates found (查無資料).');
              matchedPlates = [];
            } else {
              // Extract plates and prices from page
              matchedPlates = await page.evaluate(() => {
                const results = [];
                const allElements = Array.from(document.querySelectorAll('*'));
                const plateRegex = /^[A-Z0-9]{3,4}-[A-Z0-9]{4}$/;
                
                for (const el of allElements) {
                  const text = el.textContent.trim();
                  if (plateRegex.test(text) && el.children.length === 0) {
                    // Search up to 4 parents for price text containing '元'
                    let current = el.parentElement;
                    let price = '未知';
                    for (let depth = 0; depth < 4; depth++) {
                      if (!current) break;
                      const priceMatch = current.textContent.match(/(\d+元)/);
                      if (priceMatch) {
                        price = priceMatch[1];
                        break;
                      }
                      current = current.parentElement;
                    }
                    results.push({ plate: text, price });
                  }
                }
                return results;
              });

              console.log(`Query successful! Found ${matchedPlates.length} plates.`);
              if (matchedPlates.length > 0) {
                console.log('Plates found:', matchedPlates);
              }
            }
            querySuccess = true;
          } else {
            // Unclear state or page level error, refresh captcha and retry
            console.log('Unclear page state (possibly incorrect captcha without dialog or loading issue). Retrying...');
            
            // Take a debug screenshot of the unclear state
            await page.screenshot({ path: path.join(__dirname, 'unclear_state.png'), fullPage: true });
            const unclearText = await page.evaluate(() => document.body ? document.body.textContent : '');
            fs.writeFileSync(path.join(__dirname, 'unclear_text.txt'), unclearText, 'utf8');
            console.log('Saved unclear_state.png and unclear_text.txt for debugging.');

            // Dismiss dialog if any before clicking 換一張
            await dismissAcceptDialog(page);

            // Check if we can still find the "換一張" link
            const refreshExists = await page.locator('a:has-text("換一張")').count() > 0;
            if (refreshExists) {
              await page.click('a:has-text("換一張")');
              await page.waitForTimeout(1000);
            } else {
              console.log('Cannot find "換一張" button, reloading the page...');
              await page.goto('https://www.mvdis.gov.tw/m3-emv-plate/webpickno/queryPickNo', { waitUntil: 'networkidle', timeout: 60000 });
              await page.waitForTimeout(1000);
              await dismissAcceptDialog(page);
            }
          }
        }

        // Save result
        results.push({
          regionText: station.regionText,
          stationText: station.stationText,
          queryTerm: term,
          timestamp: new Date().toISOString(),
          plates: matchedPlates
        });
        saveResults(results);

        // Reload page to reset state for the next query
        console.log('Reloading page to reset form state...');
        await page.goto('https://www.mvdis.gov.tw/m3-emv-plate/webpickno/queryPickNo', { waitUntil: 'networkidle', timeout: 60000 });
        await page.waitForTimeout(1000);
        await dismissAcceptDialog(page);
      }
    }

    console.log('\nAll queries completed successfully!');

  } catch (err) {
    console.error('Execution Error:', err);
  } finally {
    await browser.close();
  }
}

run();
