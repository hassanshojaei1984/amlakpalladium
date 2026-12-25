const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
test('UI 01 has a canonical URL',()=>assert.match(html,/<link rel="canonical" href="https:\/\/www\.amlakpalladium\.ir\/calculators\/contractor\/">/));
test('UI 02 includes responsive mobile breakpoints',()=>assert.match(html,/@media\(max-width:760px\)/));
test('UI 03 includes print A4 rules',()=>assert.match(html,/@page\{size:A4/));
test('UI 04 includes all six work areas',()=>['contract','items','changes','statements','payments','report'].forEach(id=>assert.match(html,new RegExp(`id="${id}"`))));
test('UI 05 exposes JSON backup and restore',()=>{assert.match(html,/exportBtn/);assert.match(html,/importFile/)});
test('UI 06 has no third-party script dependency',()=>assert.doesNotMatch(html,/<script[^>]+src="https?:/i));
test('UI 07 keeps Persian RTL direction',()=>assert.match(html,/<html lang="fa" dir="rtl">/));
test('UI 08 includes light/dark theme controls',()=>assert.match(html,/themeBtn/));
test('UI 09 contains detailed print report section',()=>assert.match(html,/reportDetails/));
test('UI 10 includes advance overuse validation routing',()=>assert.match(html,/advanceOveruse/));
test('UI 11 shows contract base, approved cumulative and remaining quantity',()=>{assert.match(html,/مقدار مبنا/);assert.match(html,/تجمعی تأییدشده/);assert.match(html,/مانده پس از این دوره/)});
test('UI 12 routes contract and quantity overruns from validation list',()=>{assert.match(html,/contract-overrun/);assert.match(html,/statement-qty-overrun/)});
test('UI 13 routes payment overrun and orphan payment errors',()=>{assert.match(html,/payment-overrun/);assert.match(html,/payment-orphan/)});
test('UI 14 updates remaining quantity as current period quantity changes',()=>{assert.match(html,/data-sremain/);assert.match(html,/remaining-negative/)});
test('UI 15 revalidates immediately after saving a statement',()=>{assert.match(html,/clearStatement\(\);renderAll\(\);showErrors\(\)/)});

test('UI 16 uses quantity precision rather than whole-Toman formatting',()=>{assert.match(html,/qtyFmt/);assert.match(html,/maximumFractionDigits:6/)});
test('UI 17 distinguishes all payments from applied and unallocated payments',()=>{assert.match(html,/appliedPayments/);assert.match(html,/unallocatedPayments/);assert.match(html,/پرداخت فاقد تخصیص معتبر/)});
test('UI 18 labels contract remaining against approved gross work',()=>assert.match(html,/مانده مبلغ قرارداد پس از کارکرد ناخالص تأییدشده/));

test('UI 19 statement item table has seven matching column headers',()=>{const before=html.split('<tbody id="statementItems"')[0];const row=before.slice(before.lastIndexOf('<thead><tr>'));const header=row.slice(0,row.indexOf('</tr>'));assert.equal((header.match(/<th>/g)||[]).length,7)});
test('UI 20 prevents deleting contract items already used by statements',()=>assert.match(html,/برای حفظ سابقه مالی قابل حذف نیست/));

test('UI 21 preserves unsaved statement quantities when contract rows rerender',()=>{assert.match(html,/function renderStatementItems\(resetQuantities=false\)/);assert.match(html,/prior\.get\(i\.id\)/);assert.match(html,/data-sitem=\"\$\{safe\(i\.id\)\}\"/)});
test('UI 22 adding a contract item refreshes the statement item table',()=>assert.match(html,/addItem'\)\.onclick=\(\)=>\{data\.items\.push[\s\S]*?renderAll\(\)/));
test('UI 23 editing contract item details refreshes the linked statement row',()=>assert.match(html,/statementRow\.children\[2\]\.textContent=money\(x\.unitPrice\)/));
