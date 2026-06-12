const fs = require('fs');
const path = require('path');

const RESULTS_FILE = path.join(__dirname, 'results.json');
const CONFIG_FILE = path.join(__dirname, 'config.json');

if (!fs.existsSync(RESULTS_FILE)) {
  console.error('Error: results.json not found');
  process.exit(1);
}

let config = {
  queryTerms: ['*316*', '*777*']
};

if (fs.existsSync(CONFIG_FILE)) {
  try {
    config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  } catch (e) {
    console.error('Error parsing config.json, using defaults:', e);
  }
}

const queryTerms = config.queryTerms;
const termsClean = queryTerms.map(t => t.replace(/\*/g, ''));

const results = JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'));

// Group by station and term
const summary = {};

results.forEach(r => {
  const station = `${r.regionText} - ${r.stationText}`;
  if (!summary[station]) {
    summary[station] = {};
    termsClean.forEach(term => {
      summary[station][term] = [];
    });
  }
  
  const termKey = r.queryTerm.replace(/\*/g, '');
  if (summary[station][termKey]) {
    if (r.plates && r.plates.length > 0) {
      r.plates.forEach(p => {
        summary[station][termKey].push(`${p.plate} (${p.price})`);
      });
    }
  }
});

console.log(`# 🚗 車牌查詢結果彙整表 (${queryTerms.join(' 與 ')})\n`);

// Build table headers dynamically
const headers = ['監理所 / 站', ...queryTerms.map(t => `包含 ${t} 的車牌`)];
const separators = [':---', ...queryTerms.map(() => ':---')];

console.log(`| ${headers.join(' | ')} |`);
console.log(`| ${separators.join(' | ')} |`);

const termTotals = {};
termsClean.forEach(term => {
  termTotals[term] = 0;
});

Object.keys(summary).sort().forEach(station => {
  // Check if this station has any plates for any term
  const hasAnyPlates = termsClean.some(term => summary[station][term] && summary[station][term].length > 0);
  
  if (hasAnyPlates) {
    const row = [station];
    termsClean.forEach(term => {
      const plates = summary[station][term] || [];
      if (plates.length > 0) {
        row.push(plates.join('<br>'));
        termTotals[term] += plates.length;
      } else {
        row.push('無');
      }
    });
    console.log(`| ${row.join(' | ')} |`);
  }
});

console.log(`\n**📊 統計資訊：**`);
let grandTotal = 0;
queryTerms.forEach((term, idx) => {
  const clean = termsClean[idx];
  const count = termTotals[clean] || 0;
  console.log(`- 包含 ${term} 的車牌總計：${count} 個`);
  grandTotal += count;
});
console.log(`- 總計車牌數：${grandTotal} 個`);
