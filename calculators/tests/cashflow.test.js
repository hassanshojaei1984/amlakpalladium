const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateCashFlow } = require('../engine.js');

test('cashflow includes month-zero land and loan draw', () => {
  const r = calculateCashFlow({duration:2,totalCosts:200,landTotal:100,totalRevenue:400,loan:50,loanRate:0,discountRate:0,costStart:1,costEnd:2,revenueStart:2,revenueEnd:2,drawMonth:0,graceMonths:2,repayMonths:1});
  assert.equal(r.flows[0], -50);
  assert.equal(r.flows[1], -100);
  assert.equal(r.flows[2], 300);
  assert.equal(r.endingDebt, 50);
});

test('monthly interest is calculated on opening principal balance', () => {
  const r = calculateCashFlow({duration:3,totalCosts:0,landTotal:0,totalRevenue:0,loan:1200,loanRate:12,discountRate:0,costStart:1,costEnd:1,revenueStart:3,revenueEnd:3,drawMonth:0,graceMonths:0,repayMonths:2});
  assert.equal(r.rows[0].interest, 12);
  assert.equal(r.rows[0].principal, 600);
  assert.equal(r.rows[1].interest, 6);
  assert.equal(r.rows[1].principal, 600);
  assert.equal(r.endingDebt, 0);
});

test('NPV discounts monthly cash flows and IRR is annualized', () => {
  const r = calculateCashFlow({duration:12,totalCosts:100,landTotal:0,totalRevenue:120,loan:0,loanRate:0,discountRate:0,costStart:1,costEnd:1,revenueStart:12,revenueEnd:12,drawMonth:0,graceMonths:0,repayMonths:1});
  assert.ok(Math.abs(r.npv - 20) < 1e-8);
  assert.ok(r.irrAnnual !== null);
});

test('loan drawn after month zero starts accruing interest from draw month', () => {
  const r = calculateCashFlow({duration:3,totalCosts:0,landTotal:0,totalRevenue:0,loan:1000,loanRate:12,discountRate:0,costStart:1,costEnd:1,revenueStart:3,revenueEnd:3,drawMonth:1,graceMonths:2,repayMonths:2});
  assert.equal(r.rows[0].draw, 1000);
  assert.equal(r.rows[0].opening, 1000);
  assert.equal(r.rows[0].interest, 10);
  assert.equal(r.rows[1].interest, 10);
});

test('explicit monthly schedule replaces selected uniform cost and revenue and adds other flows', () => {
  const r = calculateCashFlow({duration:2,totalCosts:200,landTotal:0,totalRevenue:200,loan:0,loanRate:0,discountRate:0,costStart:1,costEnd:2,revenueStart:1,revenueEnd:2,drawMonth:0,graceMonths:0,repayMonths:1,monthlySchedule:[{month:1,cost:150,revenue:20,otherIn:10,otherOut:5}]});
  assert.equal(r.rows[0].projectCost,150);
  assert.equal(r.rows[0].revenue,20);
  assert.equal(r.rows[0].otherIn,10);
  assert.equal(r.rows[0].otherOut,5);
  assert.equal(r.flows[1],-125);
  assert.equal(r.flows[2],0);
});


test('manual multi-draw schedule calculates interest on accumulated balance and manual principal', () => {
  const r = calculateCashFlow({duration:3,totalCosts:0,totalRevenue:0,landTotal:0,loanFee:0,loan:999999,loanRate:12,discountRate:0,loanSchedule:[{month:0,draw:1000,principal:0},{month:2,draw:500,principal:0},{month:3,draw:0,principal:600}]});
  assert.equal(r.manualLoanPlan,true);
  assert.equal(r.totalDrawn,1500);
  assert.equal(r.rows[0].interest,10);
  assert.equal(r.rows[1].interest,15);
  assert.equal(r.rows[1].draw,500);
  assert.equal(r.rows[2].opening,1500);
  assert.equal(r.rows[2].interest,15);
  assert.equal(r.rows[2].principal,600);
  assert.equal(r.endingDebt,900);
});

test('manual loan plan rejects duplicate months and negative amounts', () => {
  assert.throws(() => calculateCashFlow({duration:3,loanSchedule:[{month:1,draw:10,principal:0},{month:1,draw:5,principal:0}]}), /تکراری/);
  assert.throws(() => calculateCashFlow({duration:3,loanSchedule:[{month:1,draw:-10,principal:0}]}), /نامنفی/);
});

test('dated presale receipts replace uniform revenue without double counting', () => {
  const r = calculateCashFlow({duration:3,totalCosts:0,totalRevenue:900,landTotal:100,loanFee:0,loan:0,loanRate:0,discountRate:0,costStart:1,costEnd:1,revenueStart:1,revenueEnd:3,presaleSchedule:[{month:1,amount:100},{month:3,amount:800}]});
  assert.equal(r.flows[1],100);
  assert.equal(r.flows[2],0);
  assert.equal(r.flows[3],800);
  assert.equal(r.presaleTotal,900);
  assert.equal(r.projectFlows[0],-100);
});

test('cashflow separates project and financing streams and estimates peak funding need', () => {
  const r = calculateCashFlow({duration:2,totalCosts:200,landTotal:100,loanFee:0,totalRevenue:300,loan:50,loanRate:0,discountRate:0,costStart:1,costEnd:2,revenueStart:2,revenueEnd:2,drawMonth:0,graceMonths:2,repayMonths:1,ownerShare:60,builderShare:40});
  assert.equal(r.projectFlows[0],-100);
  assert.equal(r.financingFlows[0],50);
  assert.equal(r.projectFlows[1],-100);
  assert.equal(r.projectFlows[2],200);
  assert.equal(r.peakFundingNeed,150);
  assert.equal(r.ownerFlows[2],30);
  assert.equal(r.builderFlows[2],20);
});

test('partner contributions are returned before profit split and do not distribute cash before deficit recovery', () => {
  const r = calculateCashFlow({duration:2,totalCosts:100,totalRevenue:300,landTotal:0,loan:0,loanRate:0,discountRate:0,costStart:1,costEnd:1,revenueStart:2,revenueEnd:2,ownerShare:50,builderShare:50,capitalSchedule:[{month:0,owner:60,builder:40}]});
  assert.equal(r.ownerFlows[0],-60);
  assert.equal(r.builderFlows[0],-40);
  assert.equal(r.projectFlows[1],-100);
  assert.equal(r.ownerFlows[1],0);
  assert.equal(r.builderFlows[1],0);
  assert.equal(r.capitalReturnOwner[2],60);
  assert.equal(r.capitalReturnBuilder[2],40);
  assert.equal(r.profitDistributionOwner[2],100);
  assert.equal(r.profitDistributionBuilder[2],100);
  assert.equal(r.ownerCapitalOutstanding,0);
  assert.equal(r.builderCapitalOutstanding,0);
});

test('partner contributions reduce peak funding need and remain outstanding when not repaid', () => {
  const r = calculateCashFlow({duration:1,totalCosts:200,totalRevenue:0,landTotal:0,loan:0,loanRate:0,discountRate:0,costStart:1,costEnd:1,revenueStart:1,revenueEnd:1,capitalSchedule:[{month:0,owner:50,builder:25}]});
  assert.equal(r.peakFundingNeed,125);
  assert.equal(r.ownerCapitalOutstanding,50);
  assert.equal(r.builderCapitalOutstanding,25);
});

test('partner capital schedule rejects duplicate months and negative amounts', () => {
  assert.throws(() => calculateCashFlow({duration:2,capitalSchedule:[{month:1,owner:10,builder:0},{month:1,owner:0,builder:10}]}), /تکراری/);
  assert.throws(() => calculateCashFlow({duration:2,capitalSchedule:[{month:1,owner:-1,builder:0}]}), /نامعتبر/);
});
