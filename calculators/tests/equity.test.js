const test = require('node:test');
const assert = require('node:assert/strict');
const { calculatePartnershipEquity, calculateCashFlow } = require('../engine.js');

test('land is included as owner non-cash contribution, not cash contribution', () => {
  const r = calculatePartnershipEquity({landValue: 5000, ownerCash: 1000, builderCash: 3000, ownerAllocatedValue: 6000, builderAllocatedValue: 4000});
  assert.equal(r.ownerContribution, 6000);
  assert.equal(r.builderContribution, 3000);
  assert.equal(r.ownerContributionShare, 1000*0 + 6000/9000*100);
  assert.equal(r.ownerAllocationShare, 60);
  assert.equal(r.ownerValueGap, 0);
  assert.equal(r.totalValueGap, 1000);
});

test('equity analysis identifies contribution and allocation mismatch', () => {
  const r = calculatePartnershipEquity({landValue: 400, ownerCash: 100, builderCash: 500, ownerAllocatedValue: 300, builderAllocatedValue: 700});
  assert.equal(r.ownerContributionShare, 50);
  assert.equal(r.ownerAllocationShare, 30);
  assert.equal(r.ownerValueGap, -200);
  assert.equal(r.builderValueGap, 200);
});

test('equity analysis rejects negative or non-finite values', () => {
  assert.throws(() => calculatePartnershipEquity({landValue: -1}), /نامنفی/);
  assert.throws(() => calculatePartnershipEquity({ownerAllocatedValue: 'abc'}), /نامنفی/);
});

test('cashflow exposes equity analysis without adding land value to cash flows', () => {
  const r = calculateCashFlow({duration:1,totalCosts:0,landTotal:0,totalRevenue:0,loan:0,discountRate:0,capitalSchedule:[{month:0,owner:100,builder:50}],landValue:900,ownerAllocatedValue:1000,builderAllocatedValue:500});
  assert.equal(r.equityAnalysis.ownerContribution,1000);
  assert.equal(r.flows[0],0);
  assert.equal(r.equityAnalysis.ownerContributionShare,1000/1050*100);
});
