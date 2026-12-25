const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('BOQ tables have mobile card labels and responsive rules', () => {
  assert.match(html, /@media\(max-width:680px\)[\s\S]*?#boqTable tr[\s\S]*?display:grid/);
  assert.match(html, /data-label="مقدار"/);
  assert.match(html, /data-label="بودجه مصوب"/);
});

test('all visible date fields use Jalali text entry, not browser Gregorian date controls', () => {
  assert.equal((html.match(/type="date"/g) || []).length, 0);
  assert.match(html, /function gregorianToJalali/);
  assert.match(html, /function todayJalali/);
  assert.match(html, /isValidJalaliDate/);
});

test('numeric formatting preserves parseable numeric values and grouping display', () => {
  assert.match(html, /const parseNumeric=/);
  assert.match(html, /const formatGrouped=/);
  assert.match(html, /toLocaleString\('fa-IR'\)/);
  assert.match(html, /el\.inputMode='decimal'/);
});

test('BOQ validation highlights invalid cells and exposes clickable issue navigation', () => {
  assert.match(html, /boqValidationPanel/);
  assert.match(html, /classList\.add\('is-invalid'\)/);
  assert.match(html, /data-issue/);
  assert.match(html, /scrollIntoView\(\{behavior:'smooth',block:'center'\}\)/);
});

test('main validation links to fields and switches to the owning section', () => {
  assert.match(html, /class="error-jump" data-target=/);
  assert.match(html, /data-tab="\$\{section\.id\}"/);
});

test('cashflow table renders labeled cells for mobile card layout', () => {
  assert.match(html, /const cfLabels=\['ماه','هزینه ساخت','دریافت فروش'/);
  assert.match(html, /data-label="\$\{cfLabels\[i\]\}"/);
  assert.match(html, /#cashflowTable tbody\{display:grid/);
  assert.match(html, /#cashflowTable td::before\{content:attr\(data-label\)/);
});

test('cashflow and equity KPI grids adapt to narrow screens', () => {
  assert.match(html, /#cashflowKpis,#equityAnalysis\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(html, /#cashflow textarea\{display:block;width:100%/);
  assert.match(html, /#cashflow \.fields\{grid-template-columns:1fr/);
});

test('scenario cards and cost breakdown table have mobile-specific layouts', () => {
  assert.match(html, /#scenarios\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(html, /#results #costTable tbody\{display:grid/);
  assert.match(html, /data-label="سهم از هزینه"/);
});

test('cashflow table restores semantic tabular layout for printing', () => {
  assert.match(html, /@media print\{[\s\S]*?#cashflowTable tbody\{display:table-row-group/);
  assert.match(html, /#cashflowTable td::before\{display:none/);
});


test('quick/pro mode buttons derive visual emphasis from the selected state', () => {
  assert.match(html, /id="proMode" aria-pressed="true"/);
  assert.doesNotMatch(html, /class="btn primary" id="proMode"/);
  assert.match(html, /button\.dataset\.selected=String\(selected\)/);
  assert.match(html, /button\.setAttribute\('aria-pressed',String\(selected\)\)/);
  assert.match(html, /\.mode-switch \.btn\[aria-pressed=\"true\"\]/);
});

test('main calculator catches local storage save and restore failures',()=>{assert.match(html,/ذخیره‌سازی در این مرورگر در دسترس نیست/);assert.match(html,/ذخیره‌سازی در دسترس نیست یا اطلاعات ذخیره‌شده قابل بازیابی نیست/)});
