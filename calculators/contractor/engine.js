/* Palladium Contractor Module — pure calculation engine. No DOM or external dependencies. */
(function (root) {
  'use strict';
  const num = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    const s = String(v ?? '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬,\s]/g, '').replace(/[٫]/g, '.');
    const n = Number(s); return Number.isFinite(n) ? n : 0;
  };
  const round = (v) => Math.round((num(v) + Number.EPSILON) * 100) / 100;
  const roundQuantity = (v) => Math.round((num(v) + Number.EPSILON) * 1000000) / 1000000;
  const clampPct = (v) => Math.max(0, Math.min(100, num(v)));
  function contractValue(contract, amendments) {
    const approved = (amendments || []).filter(a => a.status === 'approved').reduce((s, a) => s + num(a.amount), 0);
    const proposed = (amendments || []).filter(a => a.status === 'proposed').reduce((s, a) => s + num(a.amount), 0);
    const rejected = (amendments || []).filter(a => a.status === 'rejected').reduce((s, a) => s + num(a.amount), 0);
    return { initial: round(contract?.initialAmount), approvedChanges: round(approved), proposedChanges: round(proposed), rejectedChanges: round(rejected), current: round(num(contract?.initialAmount) + approved) };
  }
  function cumulativeQuantities(statements, statementIndex, itemId) {
    return roundQuantity((statements || []).slice(0, statementIndex + 1).filter(s => s.status === 'approved').reduce((sum, s) => sum + (s.items || []).filter(i => i.itemId === itemId).reduce((a, i) => a + num(i.quantity), 0), 0));
  }
  function calculateStatement(statement, settings = {}) {
    const gross = round((statement.items || []).reduce((sum, item) => sum + num(item.quantity) * num(item.unitPrice), 0));
    const adjustmentEnabled = statement.adjustmentEnabled === true;
    const adjustment = adjustmentEnabled ? round(gross * num(statement.adjustmentPct) / 100) : 0;
    const base = round(gross + adjustment);
    const retention = round(base * clampPct(settings.retentionPct) / 100);
    const insurance = round(base * clampPct(settings.insurancePct) / 100);
    const tax = round(base * clampPct(settings.taxPct) / 100);
    const advance = round(Math.min(base, Math.max(0, num(statement.advanceAmortization))));
    const penalty = round(Math.max(0, num(statement.penalty)));
    const other = round(Math.max(0, num(statement.otherDeduction)));
    const deductions = round(retention + insurance + tax + advance + penalty + other);
    return { gross, adjustment, base, retention, insurance, tax, advance, penalty, other, deductions, net: round(base - deductions) };
  }
  function summarize(data) {
    const c = contractValue(data.contract || {}, data.amendments || []);
    const approved = (data.statements || []).filter(s => s.status === 'approved');
    const statementRows = approved.map(s => ({ id: s.id, number: s.number, date: s.date, ...calculateStatement(s, data.deductions || {}) }));
    const approvedGross = round(statementRows.reduce((a, s) => a + s.gross, 0));
    const approvedAdjustment = round(statementRows.reduce((a, s) => a + s.adjustment, 0));
    const approvedNet = round(statementRows.reduce((a, s) => a + s.net, 0));
    const paymentRows = data.payments || [];
    const payments = paymentRows.reduce((a, p) => a + Math.max(0, num(p.amount)), 0);
    const approvedIds = new Set(approved.map(s => s.id));
    const appliedPayments = paymentRows.filter(p => approvedIds.has(p.statementId)).reduce((a, p) => a + Math.max(0, num(p.amount)), 0);
    const unallocatedPayments = round(payments - appliedPayments);
    const outstanding = round(approvedNet - appliedPayments);
    const certifiedGrossWithAdjustment = round(approvedGross + approvedAdjustment);
    const totalDeductions = round(statementRows.reduce((a, s) => a + s.deductions, 0));
    const advanceAmortized = round(statementRows.reduce((a, s) => a + s.advance, 0));
    const advanceBalance = round(Math.max(0, num(data.contract?.advance) - advanceAmortized));
    return { contract: c, advanceAmortized, advanceBalance, statementCount: approved.length, approvedGross, approvedAdjustment, approvedNet, totalDeductions, payments: round(payments), appliedPayments: round(appliedPayments), unallocatedPayments, outstanding, unapprovedCount: (data.statements || []).filter(s => s.status !== 'approved').length, contractRemaining: round(c.current - certifiedGrossWithAdjustment), statements: statementRows };
  }
  function validate(data) {
    const errors = [];
    const c = data.contract || {};
    const statements = data.statements || [];
    const items = data.items || [];
    const payments = data.payments || [];
    if (!String(c.title || '').trim()) errors.push({ field: 'contractTitle', message: 'عنوان قرارداد الزامی است.' });
    if (!String(c.startDate || '').trim() || !isJalaliDate(c.startDate)) errors.push({ field: 'contractStart', message: 'تاریخ شروع معتبر شمسی وارد کنید.' });
    if (num(c.initialAmount) < 0) errors.push({ field: 'contractAmount', message: 'مبلغ اولیه نمی‌تواند منفی باشد.' });
    if (num(c.advance) < 0 || num(c.advance) > num(c.initialAmount)) errors.push({ field: 'contractAdvance', message: 'پیش‌پرداخت اولیه باید بین صفر و مبلغ اولیه قرارداد باشد.' });
    (data.amendments || []).forEach((a, n) => { if (String(a.title || '').trim() && !isJalaliDate(a.date)) errors.push({ field: `change-date-${n}`, message: `تاریخ تغییر قرارداد ${n + 1} معتبر نیست.` }); });
    items.forEach((i, n) => { if (!String(i.title || '').trim()) errors.push({ field: `item-title-${n}`, message: `شرح ردیف ${n + 1} الزامی است.` }); if (num(i.unitPrice) < 0 || num(i.baseQty) < 0) errors.push({ field: `item-price-${n}`, message: `مقدار و نرخ ردیف ${n + 1} نمی‌تواند منفی باشد.` }); });
    statements.forEach((s, n) => {
      if (!s.date || !isJalaliDate(s.date)) errors.push({ field: `statement-date-${n}`, message: `تاریخ صورت‌وضعیت ${n + 1} معتبر نیست.` });
      (s.items || []).forEach((i, j) => {
        if (num(i.quantity) < 0) errors.push({ field: `statement-qty-${n}-${j}`, message: 'مقدار دوره نمی‌تواند منفی باشد.' });
        if (s.status === 'approved' && num(i.quantity) > 0) {
          const contractItem = items.find(x => x.id === i.itemId);
          const baseQty = num(contractItem?.baseQty);
          if (baseQty > 0) {
            const cumulative = cumulativeQuantities(statements, n, i.itemId);
            if (cumulative > baseQty + 1e-9) errors.push({ field: `statement-qty-overrun-${n}-${i.itemId}`, message: `مقدار تجمعی تأییدشده ردیف «${String(contractItem?.title || i.title || '').trim()}» از مقدار مبنای قراردادی بیشتر است (${round(cumulative)} از ${round(baseQty)}).` });
          }
        }
      });
      const sr = calculateStatement(s, data.deductions || {});
      if (num(s.advanceAmortization) > sr.base) errors.push({ field: `statement-advance-${n}`, message: `استهلاک پیش‌پرداخت صورت‌وضعیت ${n + 1} از مبلغ ناخالص تعدیل‌شده بیشتر است.` });
      if (sr.deductions > sr.base) errors.push({ field: `statement-deductions-${n}`, message: `کسورات صورت‌وضعیت ${n + 1} از مبلغ پایه بیشتر است.` });
    });
    const approvedAdvanceUse = statements.filter(s => s.status === 'approved').reduce((sum, s) => sum + Math.max(0, num(s.advanceAmortization)), 0);
    if (approvedAdvanceUse > num(c.advance)) errors.push({ field: 'advanceOveruse', message: 'استهلاک تجمعی پیش‌پرداخت از مبلغ پیش‌پرداخت اولیه بیشتر است.' });
    const contract = contractValue(c, data.amendments || []);
    const certified = round(statements.filter(s => s.status === 'approved').reduce((sum, s) => { const r = calculateStatement(s, data.deductions || {}); return sum + r.gross + r.adjustment; }, 0));
    if (certified > contract.current + 1e-9) errors.push({ field: 'contract-overrun', message: `ناخالص کارکرد تأییدشده به‌همراه تعدیل از مبلغ جاری قرارداد بیشتر است (${certified} از ${contract.current} تومان).` });
    payments.forEach((p, n) => {
      if (num(p.amount) <= 0) errors.push({ field: `payment-amount-${n}`, message: `مبلغ پرداخت ${n + 1} باید بیشتر از صفر باشد.` });
      if (!isJalaliDate(p.date)) errors.push({ field: `payment-date-${n}`, message: `تاریخ پرداخت ${n + 1} معتبر نیست.` });
      const linked = statements.find(s => s.id === p.statementId);
      if (!p.statementId || !linked || linked.status !== 'approved') errors.push({ field: `payment-orphan-${n}`, message: `پرداخت ${n + 1} به صورت‌وضعیت تأییدشده و معتبر متصل نیست؛ ارتباط پرداخت را اصلاح کنید.` });
    });
    statements.forEach((s, n) => {
      if (s.status !== 'approved') return;
      const paid = round(payments.filter(p => p.statementId === s.id).reduce((sum, p) => sum + Math.max(0, num(p.amount)), 0));
      const net = calculateStatement(s, data.deductions || {}).net;
      if (paid > net + 1e-9) errors.push({ field: `payment-overrun-${s.id}`, message: `پرداخت‌های مرتبط با صورت‌وضعیت ${s.number || n + 1} از خالص آن بیشتر است (${paid} از ${net} تومان).` });
    });
    return errors;
  }
  function isJalaliDate(value) {
    const normalized = String(value || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const m = normalized.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/); if (!m) return false;
    const y = +m[1], mo = +m[2], d = +m[3]; if (y < 1200 || y > 1600 || mo < 1 || mo > 12 || d < 1) return false;
    if (mo <= 6) return d <= 31; if (mo <= 11) return d <= 30;
    // Use the browser/Node Persian calendar implementation to determine Esfand length.
    try {
      const fmt = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' });
      let maxDay = 29;
      for (const gy of [y + 621, y + 622]) {
        for (let day = 1; day <= 31; day++) {
          const dt = new Date(Date.UTC(gy, 2, day));
          const parts = Object.fromEntries(fmt.formatToParts(dt).filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
          if (parts.year === y && parts.month === 12) maxDay = Math.max(maxDay, parts.day);
        }
      }
      return d <= maxDay;
    } catch (_) { return d <= 29; }
  }
  const api = { num, round, contractValue, cumulativeQuantities, calculateStatement, summarize, validate, isJalaliDate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PalladiumContractorEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
