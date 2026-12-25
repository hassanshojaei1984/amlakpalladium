'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateProject } = require('../engine.js');

function sample(overrides = {}) {
  return {
    landArea: 1000, coverage: 60, density: 300, floors: 5, basements: 1,
    sellableRatio: 82, landPrice: 1_000_000_000, acquisition: 0,
    costMode: 'unit', unitCost: 10_000_000,
    structure: 0, masonry: 0, mep: 0, finish: 0, equipment: 0, excavation: 0,
    permit: 1_000_000, design: 1_000_000, utilities: 1_000_000,
    legal: 1_000_000, management: 1_000_000,
    contingency: 10, inflation: 0, duration: 12,
    salePrice: 20_000_000, commercialPrice: 0, commercialArea: 0,
    marketing: 0, sellTax: 0, presale: 50, discount: 10,
    loan: 100_000_000, loanRate: 12, loanFee: 0,
    ownerShare: 50, builderShare: 50, discountRate: 25,
    ...overrides
  };
}

test('geometry: total density and footprint basement model are applied distinctly', () => {
  const r = calculateProject(sample());
  assert.equal(r.foot, 600);
  assert.equal(r.above, 3000);
  assert.equal(r.basement, 600);
  assert.equal(r.gross, 3600);
  assert.equal(r.sellable, 2460);
});

test('unit-rate construction: direct cost and project total reconcile', () => {
  const r = calculateProject(sample());
  assert.equal(r.direct, 36_000_000_000);
  assert.equal(r.indirect, 5_000_000);
  assert.equal(r.contingency, 3_600_500_000);
  assert.equal(r.escalated, 39_605_500_000);
  assert.equal(r.loanInterest, 6_000_000);
  assert.equal(r.totalCost, 40_611_500_000);
  assert.equal(r.revenue, 49_200_000_000);
  assert.equal(r.profit, 8_588_500_000);
  assert.equal(r.ownerProfit + r.builderProfit, r.profit);
});

test('stage mode sums only the six stage inputs', () => {
  const r = calculateProject(sample({
    costMode: 'stages', structure: 10, masonry: 20, mep: 30,
    finish: 40, equipment: 50, excavation: 60, contingency: 0,
    landPrice: 0, acquisition: 0, loan: 0, salePrice: 0,
    commercialArea: 0, commercialPrice: 0, marketing: 0
  }));
  assert.equal(r.direct, 210);
});

test('BOQ scenario multiplier changes detailed estimate costs', () => {
  const x = sample({ costMode: 'boq', contingency: 0, inflation: 0, landPrice: 0,
    acquisition: 0, loan: 0, salePrice: 0, commercialArea: 0,
    commercialPrice: 0, marketing: 0 });
  assert.equal(calculateProject(x, 100_000_000).direct, 100_000_000);
  assert.ok(Math.abs(calculateProject(x, 100_000_000, { boqMultiplier: 1.1 }).direct - 110_000_000) < 0.01);
});

test('pre-sale cash estimate is discounted and is not added to gross revenue', () => {
  const r = calculateProject(sample());
  assert.equal(r.presaleIncome, 22_140_000_000);
  assert.equal(r.revenue, 49_200_000_000);
});

test('zero denominators return NaN rather than fabricated percentages', () => {
  const r = calculateProject(sample({
    landPrice: 0, acquisition: 0, costMode: 'unit', unitCost: 0,
    permit: 0, design: 0, utilities: 0, legal: 0, management: 0,
    contingency: 0, inflation: 0, loan: 0, loanFee: 0,
    salePrice: 0, commercialArea: 0, commercialPrice: 0,
    marketing: 0, sellTax: 0
  }));
  assert.ok(Number.isNaN(r.roi));
  assert.ok(Number.isNaN(r.margin));
});

test('geometry diagnostics separate density total from floor-plate capacity without multiplying density twice', () => {
  const r = calculateProject(sample({ landArea: 1000, coverage: 60, density: 300, floors: 5, basements: 2 }));
  assert.equal(r.above, 3000);
  assert.equal(r.aboveFloorAverage, 600);
  assert.equal(r.footprintFloorCapacity, 3000);
  assert.equal(r.footprintUtilization, 100);
  assert.equal(r.basementTotal, 1200);
  assert.equal(r.gross, 4200);
  assert.equal(r.nonSellableAbove, 540);
  assert.deepEqual(r.geometryWarnings, []);
});

test('geometry diagnostic warns when average floor plate exceeds the assumed footprint', () => {
  const r = calculateProject(sample({ landArea: 1000, coverage: 50, density: 300, floors: 5 }));
  assert.equal(r.aboveFloorAverage, 600);
  assert.equal(r.footprintFloorCapacity, 2500);
  assert.equal(r.footprintUtilization, 120);
  assert.equal(r.geometryWarnings.length, 1);
});
