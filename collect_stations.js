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

const CONFIG_FILE = path.join(__dirname, 'config.json');
let config = {
  carType: 'C',
  energyType: 'C',
  plateType: '1',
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

async function run() {
  const browser = await chromium.launch({
    executablePath: getChromeExecutable(),
    headless: false
  });
  const page = await browser.newPage();

  try {
    console.log('Navigating to MV DIS...');
    await page.goto('https://www.mvdis.gov.tw/m3-emv-plate/webpickno/queryPickNo', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);

    // Click accept (find the visible one)
    const count = await page.locator('#btnConfirmYes').count();
    let clicked = false;
    for (let i = 0; i < count; i++) {
      const btn = page.locator('#btnConfirmYes').nth(i);
      if (await btn.isVisible()) {
        await btn.click();
        clicked = true;
        break;
      }
    }
    if (!clicked) throw new Error('Could not find visible accept button');
    await page.waitForTimeout(1000);

    const regions = [
      { value: '2', text: '臺北市' },
      { value: '3', text: '高雄市' },
      { value: '4', text: '臺北區' },
      { value: '5', text: '新竹區' },
      { value: '6', text: '臺中區' },
      { value: '7', text: '嘉義區' },
      { value: '8', text: '高雄區' }
    ];

    // Filter regions if config.regionsFilter is set
    let activeRegions = regions;
    if (config.regionsFilter && config.regionsFilter.length > 0) {
      activeRegions = regions.filter(r => config.regionsFilter.includes(r.text));
      console.log(`Filtering regions. Active: ${activeRegions.map(r => r.text).join(', ')}`);
    }

    const allStationsData = [];

    for (const region of activeRegions) {
      console.log(`\n--- Processing Region: ${region.text} (${region.value}) ---`);
      
      // Clear stations before selecting region to avoid race conditions
      await page.evaluate(() => {
        const sel = document.querySelector('#selStationCode');
        if (sel) sel.innerHTML = '<option value="0">請選擇</option>';
        const win = document.querySelector('#selWindowNo');
        if (win) win.innerHTML = '<option value="0">請選擇</option>';
        const plate = document.querySelector('#selPlateType');
        if (plate) plate.innerHTML = '<option value="0">請選擇</option>';
      });

      await page.selectOption('#selDeptCode', region.value);
      
      // Wait for Station to load (options > 1)
      await page.waitForFunction(() => {
        const sel = document.querySelector('#selStationCode');
        return sel && sel.options.length > 1;
      }, { timeout: 10000 });

      // Get stations
      let stations = await page.evaluate(() => {
        const sel = document.querySelector('#selStationCode');
        return Array.from(sel.options)
          .filter(o => o.value !== '0')
          .map(o => ({ value: o.value, text: o.textContent.trim() }));
      });

      // Filter stations if config.stationsFilter is set
      if (config.stationsFilter && config.stationsFilter.length > 0) {
        stations = stations.filter(s => config.stationsFilter.includes(s.text));
      }

      console.log(`Found ${stations.length} matching stations in region ${region.text}.`);

      for (const station of stations) {
        console.log(`  Processing Station: ${station.text} (${station.value})...`);
        
        // Clear window and plate options before selecting station
        await page.evaluate(() => {
          const win = document.querySelector('#selWindowNo');
          if (win) win.innerHTML = '<option value="0">請選擇</option>';
          const plate = document.querySelector('#selPlateType');
          if (plate) plate.innerHTML = '<option value="0">請選擇</option>';
        });

        await page.selectOption('#selStationCode', station.value);

        // Wait for Window No to load
        let windowLoaded = false;
        try {
          await page.waitForFunction(() => {
            const sel = document.querySelector('#selWindowNo');
            return sel && sel.options.length > 1;
          }, { timeout: 5000 });
          windowLoaded = true;
        } catch (e) {
          console.log(`    Timeout waiting for Window No for station ${station.text}`);
        }

        if (!windowLoaded) {
          console.log(`    No windows loaded, skipping.`);
          continue;
        }

        const windows = await page.evaluate(() => {
          const sel = document.querySelector('#selWindowNo');
          if (!sel) return [];
          return Array.from(sel.options)
            .filter(o => o.value !== '0')
            .map(o => ({ value: o.value, text: o.textContent.trim() }));
        });

        if (windows.length === 0) {
          console.log(`    No valid windows available, skipping.`);
          continue;
        }

        // Select the first window
        const firstWin = windows[0].value;
        console.log(`    Selecting Window: ${windows[0].text} (${firstWin})`);
        await page.selectOption('#selWindowNo', firstWin);
        await page.waitForTimeout(300);

        // Select Car Type from config
        await page.selectOption('#selCarType', config.carType);
        await page.waitForTimeout(300);

        // Select Energy Type from config
        // Clear plate types first
        await page.evaluate(() => {
          const plate = document.querySelector('#selPlateType');
          if (plate) plate.innerHTML = '<option value="0">請選擇</option>';
        });
        await page.selectOption('#selEnergyType', config.energyType);

        // Wait for Plate Type to load
        let hasPlates = false;
        let plateOptions = [];
        try {
          await page.waitForFunction(() => {
            const sel = document.querySelector('#selPlateType');
            return sel && sel.options.length > 1;
          }, { timeout: 5000 });

          plateOptions = await page.evaluate(() => {
            const sel = document.querySelector('#selPlateType');
            return Array.from(sel.options).map(o => ({ value: o.value, text: o.textContent.trim() }));
          });

          // Check if configured plateType is present
          hasPlates = plateOptions.some(o => o.value === config.plateType);
        } catch (e) {
          // Timeout or no options loaded
        }

        console.log(`    Has configured plate type (${config.plateType}): ${hasPlates}`);

        if (hasPlates) {
          allStationsData.push({
            regionValue: region.value,
            regionText: region.text,
            stationValue: station.value,
            stationText: station.text,
            windowValue: firstWin,
            windowText: windows[0].text
          });
        }

        await page.waitForTimeout(300);
      }
    }

    console.log(`\nTotal queryable stations found: ${allStationsData.length}`);
    fs.writeFileSync(path.join(__dirname, 'queryable_stations.json'), JSON.stringify(allStationsData, null, 2));
    console.log('Saved to queryable_stations.json');

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await browser.close();
  }
}

run();
