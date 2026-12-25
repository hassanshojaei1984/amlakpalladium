/* Palladium Project Calculator Engine v1.2
 * Pure calculation module: no DOM, storage, network, or UI dependencies.
 * Monetary inputs/outputs are in Toman; area inputs/outputs are in m².
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PalladiumProjectEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function calculateProject(input, boqTotal = 0, options = {}) {
    const x = { ...input };
    const land = x.landArea;
    const foot = land * x.coverage / 100;
    const above = land * x.density / 100;
    const grossAbove = above;
    const basement = foot * x.basements;
    const gross = grossAbove + basement;
    const aboveFloorAverage = x.floors > 0 ? grossAbove / x.floors : NaN;
    const footprintFloorCapacity = foot * x.floors;
    const footprintUtilization = footprintFloorCapacity > 0 ? grossAbove / footprintFloorCapacity * 100 : NaN;
    const basementTotal = basement;
    const sellable = grossAbove * x.sellableRatio / 100;
    const nonSellableAbove = grossAbove - sellable;
    const geometryWarnings = [];
    if (Number.isFinite(aboveFloorAverage) && aboveFloorAverage > foot + 0.01) {
      geometryWarnings.push('میانگین زیربنای ناخالص هر طبقه از سطح اشغال محاسباتی بیشتر است؛ هندسه طبقات، پیش‌آمدگی‌ها یا تعریف سطح اشغال باید جداگانه بررسی شود.');
    }

    const boqMultiplier = Number(options.boqMultiplier ?? 1);
    let direct = x.costMode === 'boq'
      ? boqTotal * boqMultiplier
      : (x.costMode === 'stages'
        ? x.structure + x.masonry + x.mep + x.finish + x.equipment + x.excavation
        : gross * x.unitCost);

    const indirect = x.permit + x.design + x.utilities + x.legal + x.management;
    const contingency = (direct + indirect) * x.contingency / 100;
    const midInfl = Math.pow(1 + x.inflation / 100, Math.max(0, x.duration) / 2) - 1;
    const escalated = (direct + indirect + contingency) * (1 + midInfl);
    const landTotal = x.landPrice + x.acquisition;
    const loanInterest = x.loan * Math.max(0, x.loanRate) / 100 * (Math.max(0, x.duration) / 12) * 0.5;
    const finance = x.loanFee + loanInterest;
    const sellGross = sellable * x.salePrice + x.commercialArea * x.commercialPrice;
    const presaleIncome = sellable * x.salePrice * (x.presale / 100) * (1 - x.discount / 100);
    const tax = sellGross * x.sellTax / 100;
    const saleCosts = x.marketing + tax;
    const totalCost = landTotal + escalated + finance + saleCosts;
    const revenue = sellGross;
    const profit = revenue - totalCost;
    const roi = totalCost ? profit / totalCost * 100 : NaN;
    const margin = revenue ? profit / revenue * 100 : NaN;
    const breakEven = sellable + x.commercialArea > 0
      ? totalCost / (sellable + x.commercialArea)
      : NaN;
    const shareSum = x.ownerShare + x.builderShare;
    const ownerProfit = shareSum ? profit * x.ownerShare / shareSum : NaN;
    const builderProfit = shareSum ? profit * x.builderShare / shareSum : NaN;
    const annualDiscount = x.discountRate / 100;
    const npv = profit / Math.pow(1 + annualDiscount, Math.max(0, x.duration) / 12);

    return {
      x, foot, above, aboveFloorAverage, footprintFloorCapacity, footprintUtilization,
      basement, basementTotal, gross, sellable, nonSellableAbove, geometryWarnings, direct, indirect,
      contingency, midInfl, escalated, landTotal, loanInterest, finance,
      sellGross, presaleIncome, tax, saleCosts, totalCost, revenue, profit,
      roi, margin, breakEven, ownerProfit, builderProfit, npv
    };
  }


  function calculatePartnershipEquity(input = {}) {
    const nonNegative = (value, label) => {
      const n = Number(value ?? 0);
      if (!Number.isFinite(n) || n < 0) throw new Error(label + ' باید عددی نامنفی باشد.');
      return n;
    };
    const landValue = nonNegative(input.landValue, 'ارزش روز زمین');
    const ownerCash = nonNegative(input.ownerCash, 'آورده نقدی مالک');
    const builderCash = nonNegative(input.builderCash, 'آورده نقدی سازنده');
    const ownerAllocated = nonNegative(input.ownerAllocatedValue, 'ارزش واحدهای تخصیصی مالک');
    const builderAllocated = nonNegative(input.builderAllocatedValue, 'ارزش واحدهای تخصیصی سازنده');
    const ownerContribution = landValue + ownerCash;
    const builderContribution = builderCash;
    const totalContribution = ownerContribution + builderContribution;
    const totalAllocated = ownerAllocated + builderAllocated;
    const ownerContributionShare = totalContribution ? ownerContribution / totalContribution * 100 : null;
    const builderContributionShare = totalContribution ? builderContribution / totalContribution * 100 : null;
    const ownerAllocationShare = totalAllocated ? ownerAllocated / totalAllocated * 100 : null;
    const builderAllocationShare = totalAllocated ? builderAllocated / totalAllocated * 100 : null;
    return {
      landValue, ownerCash, builderCash, ownerContribution, builderContribution,
      totalContribution, ownerAllocated, builderAllocated, totalAllocated,
      ownerContributionShare, builderContributionShare, ownerAllocationShare,
      builderAllocationShare,
      ownerValueGap: ownerAllocated - ownerContribution,
      builderValueGap: builderAllocated - builderContribution,
      totalValueGap: totalAllocated - totalContribution,
      isComparable: totalContribution > 0 && totalAllocated > 0
    };
  }

  function calculateCashFlow(input) {
    const n = Math.max(1, Math.min(600, Math.floor(Number(input.duration) || 1)));
    const costStart = Math.max(1, Math.min(n, Math.floor(Number(input.costStart) || 1)));
    const costEnd = Math.max(costStart, Math.min(n, Math.floor(Number(input.costEnd) || n)));
    const revenueStart = Math.max(0, Math.min(n, Math.floor(Number(input.revenueStart) || n)));
    const revenueEnd = Math.max(revenueStart, Math.min(n, Math.floor(Number(input.revenueEnd) || n)));
    const drawMonth = Math.max(0, Math.min(n, Math.floor(Number(input.drawMonth) || 0)));
    const grace = Math.max(0, Math.min(n, Math.floor(Number(input.graceMonths) || 0)));
    const repayMonths = Math.max(1, Math.min(n, Math.floor(Number(input.repayMonths) || 1)));
    const totalCosts = Math.max(0, Number(input.totalCosts) || 0);
    const totalRevenue = Math.max(0, Number(input.totalRevenue) || 0);
    const loan = Math.max(0, Number(input.loan) || 0);
    const loanSchedule = Array.isArray(input.loanSchedule) ? input.loanSchedule : [];
    const manualLoanPlan = loanSchedule.length > 0;
    const loanByMonth = new Map();
    for (const item of loanSchedule) {
      const month = Number(item.month);
      if (!Number.isInteger(month) || month < 0 || month > n) throw new Error('ماه برنامه تسهیلات خارج از محدوده است.');
      const draw = Number(item.draw) || 0, principal = Number(item.principal) || 0;
      if (draw < 0 || principal < 0 || !Number.isFinite(draw) || !Number.isFinite(principal)) throw new Error('مبالغ برداشت و بازپرداخت باید عدد نامنفی باشند.');
      if (loanByMonth.has(month)) throw new Error('ماه تکراری در برنامه تسهیلات ثبت شده است.');
      loanByMonth.set(month, {draw, principal});
    }
    const annualRate = Math.max(0, Number(input.loanRate) || 0) / 100;
    const annualDiscount = Math.max(0, Number(input.discountRate) || 0) / 100;
    const flows = Array(n + 1).fill(0);
    const rows = [];
    const schedule = Array.isArray(input.monthlySchedule) ? input.monthlySchedule : [];
    const byMonth = new Map(schedule.filter(z => Number.isInteger(Number(z.month)) && Number(z.month) >= 0 && Number(z.month) <= n).map(z => [Number(z.month), z]));
    const presaleSchedule = Array.isArray(input.presaleSchedule) ? input.presaleSchedule : [];
    const presaleByMonth = new Map();
    for (const item of presaleSchedule) { const m=Number(item.month), amount=Number(item.amount); if(!Number.isInteger(m)||m<0||m>n||!Number.isFinite(amount)||amount<0) throw new Error('برنامه پیش‌فروش دارای ماه یا مبلغ نامعتبر است.'); if(presaleByMonth.has(m)) throw new Error('ماه تکراری در برنامه پیش‌فروش ثبت شده است.'); presaleByMonth.set(m,{amount,kind:String(item.kind||'installment')}); }
    // Month zero is land/acquisition and financing fee; construction costs are spread evenly over the selected window.
    flows[0] -= Math.max(0, Number(input.landTotal) || 0) + Math.max(0, Number(input.loanFee) || 0);
    const costMonths = costEnd - costStart + 1;
    for (let m = costStart; m <= costEnd; m++) flows[m] -= totalCosts / costMonths;
    // Explicit monthly rows replace the evenly distributed project cost/revenue for that month.
    for (const [m, z] of byMonth) {
      if (m > 0 && z.cost !== undefined && z.cost !== null && z.cost !== '') flows[m] += totalCosts / costMonths - Math.max(0, Number(z.cost) || 0);
      if (!presaleByMonth.size && z.revenue !== undefined && z.revenue !== null && z.revenue !== '') {
        const base = (m >= revenueStart && m <= revenueEnd) ? totalRevenue / (revenueEnd - revenueStart + 1) : 0;
        flows[m] += Math.max(0, Number(z.revenue) || 0) - base;
      }
      flows[m] += Math.max(0, Number(z.otherIn) || 0) - Math.max(0, Number(z.otherOut) || 0);
    }
    if (presaleByMonth.size) {
      for (const [m,z] of presaleByMonth) flows[m]+=z.amount;
    } else if (revenueEnd >= revenueStart) {
      const revenueMonths = revenueEnd - revenueStart + 1;
      for (let m = revenueStart; m <= revenueEnd; m++) flows[m] += totalRevenue / revenueMonths;
    }
    if (!manualLoanPlan && loan > 0) flows[drawMonth] += loan;
    if (manualLoanPlan) for (const [m, z] of loanByMonth) flows[m] += z.draw;
    const repaymentStart = Math.max(drawMonth + grace + 1, 1);
    const principalMonths = Math.min(repayMonths, Math.max(0, n - repaymentStart + 1));
    const principalInstallment = principalMonths ? loan / repayMonths : 0;
    let balance = !manualLoanPlan && drawMonth === 0 ? loan : 0;
    let totalDrawn = manualLoanPlan ? 0 : loan;
    if (manualLoanPlan && loanByMonth.has(0)) { const z0=loanByMonth.get(0); balance += z0.draw; totalDrawn += z0.draw; const p0=Math.min(balance,z0.principal); balance-=p0; flows[0]-=p0; }
    for (let m = 1; m <= n; m++) {
      const planItem = loanByMonth.get(m) || {draw:0,principal:0};
      if (manualLoanPlan && planItem.draw > 0) { balance += planItem.draw; totalDrawn += planItem.draw; }
      if (!manualLoanPlan && m === drawMonth && drawMonth > 0) balance += loan;
      const opening = balance;
      const interest = opening * annualRate / 12;
      let principal = 0;
      if (manualLoanPlan) { principal = Math.min(balance, planItem.principal); balance -= principal; }
      else if (m >= repaymentStart && principalMonths > 0 && balance > 0) { principal = Math.min(balance, principalInstallment); balance -= principal; }
      flows[m] -= interest + principal;
      rows.push({ month:m, opening, draw:manualLoanPlan?planItem.draw:(m===drawMonth?loan:0), interest, principal, closing:balance, projectCost: byMonth.has(m) && byMonth.get(m).cost !== undefined && byMonth.get(m).cost !== '' ? Math.max(0,Number(byMonth.get(m).cost)||0) : ((m>=costStart&&m<=costEnd)?totalCosts/costMonths:0), revenue:presaleByMonth.size?(presaleByMonth.get(m)?.amount||0):(byMonth.has(m) && byMonth.get(m).revenue !== undefined && byMonth.get(m).revenue !== '' ? Math.max(0,Number(byMonth.get(m).revenue)||0) : ((m>=revenueStart&&m<=revenueEnd)?totalRevenue/(revenueEnd-revenueStart+1):0)), otherIn:byMonth.has(m)?Math.max(0,Number(byMonth.get(m).otherIn)||0):0, otherOut:byMonth.has(m)?Math.max(0,Number(byMonth.get(m).otherOut)||0):0, net:flows[m] });
    }
    const capitalSchedule = Array.isArray(input.capitalSchedule) ? input.capitalSchedule : [];
    const capitalByMonth = new Map();
    for (const item of capitalSchedule) { const m=Number(item.month), owner=Number(item.owner)||0, builder=Number(item.builder)||0; if(!Number.isInteger(m)||m<0||m>n||![owner,builder].every(v=>Number.isFinite(v)&&v>=0)) throw new Error('برنامه آورده شرکا دارای ماه یا مبلغ نامعتبر است.'); if(capitalByMonth.has(m)) throw new Error('ماه تکراری در برنامه آورده شرکا ثبت شده است.'); capitalByMonth.set(m,{owner,builder}); }
    const projectFlows=Array(n+1).fill(0), financingFlows=Array(n+1).fill(0), ownerFlows=Array(n+1).fill(0), builderFlows=Array(n+1).fill(0), capitalReturnOwner=Array(n+1).fill(0), capitalReturnBuilder=Array(n+1).fill(0), profitDistributionOwner=Array(n+1).fill(0), profitDistributionBuilder=Array(n+1).fill(0);
    const ownerShare=Math.max(0,Number(input.ownerShare)||0), builderShare=Math.max(0,Number(input.builderShare)||0), shareTotal=ownerShare+builderShare;
    let cumulativeNet=0, peakFundingNeed=0, lowestCumulative=0, ownerCapitalOutstanding=0, builderCapitalOutstanding=0, availableCash=0;
    for(let m=0;m<=n;m++){
      const contribution=capitalByMonth.get(m)||{owner:0,builder:0};
      ownerCapitalOutstanding+=contribution.owner; builderCapitalOutstanding+=contribution.builder;
      ownerFlows[m]-=contribution.owner; builderFlows[m]-=contribution.builder;
      const z=byMonth.get(m)||{};
      const baseCost=(m>=costStart&&m<=costEnd)?totalCosts/(costEnd-costStart+1):0;
      const cost=m===0?0:(z.cost!==undefined&&z.cost!==''?Math.max(0,Number(z.cost)||0):baseCost);
      const baseRevenue=(m>=revenueStart&&m<=revenueEnd)?totalRevenue/(revenueEnd-revenueStart+1):0;
      const rev=presaleByMonth.size?(presaleByMonth.get(m)?.amount||0):(z.revenue!==undefined&&z.revenue!==''?Math.max(0,Number(z.revenue)||0):baseRevenue);
      const otherIn=Math.max(0,Number(z.otherIn)||0), otherOut=Math.max(0,Number(z.otherOut)||0);
      projectFlows[m]=rev+otherIn-cost-otherOut-(m===0?(Math.max(0,Number(input.landTotal)||0)+Math.max(0,Number(input.loanFee)||0)):0);
      const draw=m===0?(manualLoanPlan?(loanByMonth.get(0)?.draw||0):(!manualLoanPlan&&drawMonth===0?loan:0)):(manualLoanPlan?(loanByMonth.get(m)?.draw||0):(!manualLoanPlan&&m===drawMonth?loan:0));
      const principal=m===0?(manualLoanPlan?Math.min(draw,loanByMonth.get(0)?.principal||0):0):(rows[m-1]?.principal||0);
      const interest=m===0?0:(rows[m-1]?.interest||0);
      financingFlows[m]=draw-principal-interest;
      const net=projectFlows[m]+financingFlows[m]+contribution.owner+contribution.builder; cumulativeNet+=net; availableCash+=net; lowestCumulative=Math.min(lowestCumulative,cumulativeNet); peakFundingNeed=Math.max(peakFundingNeed,-lowestCumulative);
      // Waterfall: return contributed capital pro-rata to outstanding balances, then split residual profit by agreed shares.
      if(m>0 && projectFlows[m]+financingFlows[m]>0){
        let distributable=Math.max(0,availableCash);
        const outstanding=ownerCapitalOutstanding+builderCapitalOutstanding;
        const capitalReturn=Math.min(distributable,outstanding);
        if(capitalReturn>0 && outstanding>0){ const ownerReturn=Math.min(ownerCapitalOutstanding,capitalReturn*ownerCapitalOutstanding/outstanding); const builderReturn=Math.min(builderCapitalOutstanding,capitalReturn-ownerReturn); capitalReturnOwner[m]=ownerReturn; capitalReturnBuilder[m]=builderReturn; ownerCapitalOutstanding-=ownerReturn; builderCapitalOutstanding-=builderReturn; ownerFlows[m]+=ownerReturn; builderFlows[m]+=builderReturn; distributable-=ownerReturn+builderReturn; }
        if(distributable>0 && shareTotal){ profitDistributionOwner[m]=distributable*ownerShare/shareTotal; profitDistributionBuilder[m]=distributable*builderShare/shareTotal; ownerFlows[m]+=profitDistributionOwner[m]; builderFlows[m]+=profitDistributionBuilder[m]; distributable-=profitDistributionOwner[m]+profitDistributionBuilder[m]; }
        availableCash=distributable;
      }
    }
    const npv = flows.reduce((sum, cf, m) => sum + cf / Math.pow(1 + annualDiscount, m / 12), 0);
    const valueAt = rate => flows.reduce((sum, cf, m) => sum + cf / Math.pow(1 + rate, m), 0);
    let lo = -0.999999, hi = 10, irrMonthly = null;
    let flo = valueAt(lo), fhi = valueAt(hi);
    if (Number.isFinite(flo) && Number.isFinite(fhi) && flo * fhi <= 0) {
      for (let i=0;i<160;i++) { const mid=(lo+hi)/2, fm=valueAt(mid); if (Math.abs(fm)<0.01) {lo=hi=mid;break;} if (flo*fm<=0) {hi=mid;fhi=fm;} else {lo=mid;flo=fm;} }
      irrMonthly=(lo+hi)/2;
    }
    const irrAnnual = irrMonthly===null ? null : Math.pow(1+irrMonthly,12)-1;
    const totalIn = flows.reduce((a,v)=>a+Math.max(0,v),0);
    const totalOut = flows.reduce((a,v)=>a+Math.max(0,-v),0);
    const projectNpv=projectFlows.reduce((sum,cf,m)=>sum+cf/Math.pow(1+annualDiscount,m/12),0);
    const ownerNet=ownerFlows.reduce((a,b)=>a+b,0), builderNet=builderFlows.reduce((a,b)=>a+b,0);
    const ownerCashTotal=capitalSchedule.reduce((a,z)=>a+(Number(z.owner)||0),0);
    const builderCashTotal=capitalSchedule.reduce((a,z)=>a+(Number(z.builder)||0),0);
    const equityAnalysis=calculatePartnershipEquity({landValue:input.landValue,ownerCash:ownerCashTotal,builderCash:builderCashTotal,ownerAllocatedValue:input.ownerAllocatedValue,builderAllocatedValue:input.builderAllocatedValue});
    return { flows, rows, npv, projectNpv, irrMonthly, irrAnnual, totalIn, totalOut, endingDebt:balance, repaymentStart, principalMonths, totalDrawn, manualLoanPlan, projectFlows, financingFlows, ownerFlows, builderFlows, capitalReturnOwner, capitalReturnBuilder, profitDistributionOwner, profitDistributionBuilder, ownerCapitalOutstanding, builderCapitalOutstanding, ownerNet, builderNet, peakFundingNeed, presaleTotal:presaleSchedule.reduce((a,z)=>a+(Number(z.amount)||0),0), hasPresaleSchedule:presaleByMonth.size>0, equityAnalysis };
  }

  return { calculateProject, calculateCashFlow, calculatePartnershipEquity };
});
