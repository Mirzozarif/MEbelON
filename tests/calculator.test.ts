import assert from 'node:assert/strict';
import test from 'node:test';

import { calculateAccessoriesCost, calculateEstimate, drawerColumnsFor, dividersFor } from '../src/features/calculator/engine';
import type { CalculatorConfig, CalculatorInput, Material } from '../src/types';

const config: CalculatorConfig = {
  currency: 'TJS',
  sheetWastePercent: 15,
  edgeWastePercent: 10,
  laborRatePerM2: 220,
  edgeBandingRatePerM: 25,
  installationRatePerM2: 120,
  installationFixed: 250,
  manufacturingOverheadPercent: 12,
  targetMarginPercent: 25,
  hardwareTiers: [
    { id: 'economy', name: { ru: 'Эконом', tj: 'Иқтисодӣ', en: 'Economy' }, perDoor: 90, perDrawer: 180, perShelf: 15 },
    { id: 'standard', name: { ru: 'Стандарт', tj: 'Стандарт', en: 'Standard' }, perDoor: 160, perDrawer: 280, perShelf: 20 },
    { id: 'premium', name: { ru: 'Премиум', tj: 'Премиум', en: 'Premium' }, perDoor: 320, perDrawer: 520, perShelf: 30 },
  ],
  accessories: [
    { id: 'lighting', name: { ru: 'Подсветка', tj: 'Равшанӣ', en: 'Lighting' }, price: 650, unit: 'fixed' },
    { id: 'soft', name: { ru: 'Доводчики', tj: 'Ҳаракати нарм', en: 'Soft close' }, price: 120, unit: 'per_door' },
    { id: 'organizer', name: { ru: 'Органайзер', tj: 'Ташкилотчӣ', en: 'Organizer' }, price: 450, unit: 'per_drawer' },
    { id: 'mirror', name: { ru: 'Зеркало', tj: 'Оина', en: 'Mirror' }, price: 1400, unit: 'per_m2' },
  ],
};

const materials: Material[] = [
  {
    id: 'board-ldsp',
    name: { ru: 'ЛДСП Белый', tj: 'ЛДСП Сафед', en: 'White LDSP' },
    kind: 'board',
    pricePerUnit: 280,
    sheetWidthMm: 2800,
    sheetHeightMm: 2070,
    thicknessMm: 16,
    colorHex: '#F4F1EA',
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'edge-pvc',
    name: { ru: 'Кромка ПВХ', tj: 'Кромкаи ПВХ', en: 'PVC edge' },
    kind: 'edge',
    pricePerUnit: 22,
    sheetWidthMm: 0,
    sheetHeightMm: 0,
    thicknessMm: 0,
    colorHex: '#FFFFFF',
    isActive: true,
    sortOrder: 2,
  },
];

const baseInput: CalculatorInput = {
  furnitureType: 'wardrobe',
  heightMm: 2400,
  widthMm: 2000,
  depthMm: 600,
  boardThicknessMm: 16,
  shelves: 4,
  doors: 3,
  drawers: 0,
  materialId: 'board-ldsp',
  edgeMaterialId: 'edge-pvc',
  hardwareTierId: 'standard',
  edgeBanding: true,
};

test('wardrobe sample: area, sheets, edge banding and costs are deterministic', () => {
  const result = calculateEstimate(baseInput, config, materials);
  assert.equal(result.ok, true);

  // sides 2*2.4*0.6=2.88; top/bottom 2*2*0.6=2.4; back 4.8; shelves 4*2*0.6=4.8
  // dividers 1*2.4*0.6=1.44; fronts 2*2.4=4.8
  assert.equal(result.boardAreaBreakdown.sides, 2.88);
  assert.equal(result.boardAreaBreakdown.topBottom, 2.4);
  assert.equal(result.boardAreaBreakdown.back, 4.8);
  assert.equal(result.boardAreaBreakdown.shelves, 4.8);
  assert.equal(result.boardAreaBreakdown.dividers, 1.44);
  assert.equal(result.boardAreaBreakdown.fronts, 4.8);
  assert.equal(result.boardAreaM2, 21.12);

  // Sheet 2.8*2.07=5.796 m². Consumption 21.12*1.15=24.288 -> 5 sheets.
  assert.equal(result.sheetAreaM2, 5.796);
  assert.equal(result.sheetsRequired, 5);
  assert.equal(result.boardCost, 8114.4); // 5 * 5.796 * 280

  // Raw edge: 4*2.4 + 4*2 + 4*4*2 + 1*4*2.4 + 2*(2+2.4) = 9.6+8+32+9.6+8.8 = 68 m; +10% = 74.8 m.
  assert.equal(result.edgeLengthM, 74.8);
  assert.equal(result.edgeCost, 1645.6);

  // Hardware: 3*160 + 4*20 = 560.
  assert.equal(result.hardwareCost, 560);
  assert.equal(result.materialCost, 10320);

  // Labour: 21.12*220=4646.4; edge labour 74.8*25=1870; overhead 12% of 16836.4=2020.37.
  assert.equal(result.laborCost, 4646.4);
  assert.equal(result.edgeLaborCost, 1870);
  assert.equal(result.overheadCost, 2020.37);

  // Installation: 21.12*120+250=2784.4. Production cost 21641.17.
  assert.equal(result.installationCost, 2784.4);
  assert.equal(result.productionCost, 21641.17);

  // 25% margin on price: cost / 0.75; profit = price - cost.
  assert.equal(result.sellingPrice, 28854.89);
  assert.equal(result.estimatedProfit, 7213.72);
  assert.equal(result.actualMarginPercent, 25);
});

test('zero doors and no edge banding switch off the related cost lines', () => {
  const result = calculateEstimate(
    { ...baseInput, doors: 0, shelves: 2, edgeBanding: false, furnitureType: 'shelving' },
    config,
    materials,
  );
  assert.equal(result.ok, true);
  assert.equal(result.boardAreaBreakdown.fronts, 0);
  assert.equal(result.boardAreaBreakdown.dividers, 0);
  assert.equal(result.edgeLengthM, 0);
  assert.equal(result.edgeCost, 0);
  assert.equal(result.edgeLaborCost, 0);
  assert.equal(result.hardwareCost, 40);
});

test('drawers add fronts, boxes and hardware cost', () => {
  const withoutDrawers = calculateEstimate(baseInput, config, materials);
  const withDrawers = calculateEstimate({ ...baseInput, drawers: 3 }, config, materials);
  assert.equal(withDrawers.ok, true);

  // 3 doors -> 2 drawer columns, each 1 m wide. Fronts: 3*1*0.22=0.66.
  assert.equal(drawerColumnsFor({ doors: 3 }), 2);
  assert.equal(withDrawers.boardAreaBreakdown.drawerFronts, 0.66);
  // Boxes: 3*(1*0.6 + 2*0.6*0.2 + 2*1*0.2)=3*1.24=3.72.
  assert.equal(withDrawers.boardAreaBreakdown.drawerBoxes, 3.72);
  assert.ok(withDrawers.boardAreaM2 > withoutDrawers.boardAreaM2);
  assert.equal(withDrawers.hardwareCost - withoutDrawers.hardwareCost, 3 * 280);
});

test('divider rule applies only to wardrobe and kitchen', () => {
  assert.equal(dividersFor({ doors: 0, furnitureType: 'wardrobe' }), 0);
  assert.equal(dividersFor({ doors: 1, furnitureType: 'wardrobe' }), 0);
  assert.equal(dividersFor({ doors: 2, furnitureType: 'wardrobe' }), 0);
  assert.equal(dividersFor({ doors: 3, furnitureType: 'wardrobe' }), 1);
  assert.equal(dividersFor({ doors: 5, furnitureType: 'kitchen' }), 2);
  assert.equal(dividersFor({ doors: 4, furnitureType: 'cabinet' }), 0);
});

test('invalid inputs return errors and never a price', () => {
  const invalid = calculateEstimate(
    { ...baseInput, widthMm: 50, shelves: -1, hardwareTierId: 'standard', edgeMaterialId: 'missing' },
    config,
    materials,
  );
  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.includes('invalid_dimensions'));
  assert.ok(invalid.errors.includes('invalid_counts'));
  assert.ok(invalid.errors.includes('edge_material_missing'));
  assert.equal(invalid.sellingPrice, 0);
});

test('a board material cannot be used as edge banding', () => {
  const result = calculateEstimate({ ...baseInput, edgeMaterialId: 'board-ldsp' }, config, materials);
  assert.equal(result.ok, false);
  assert.ok(result.errors.includes('edge_material_kind'));
});

test('zero target margin sells at production cost', () => {
  const result = calculateEstimate(baseInput, { ...config, targetMarginPercent: 0 }, materials);
  assert.equal(result.ok, true);
  assert.equal(result.sellingPrice, result.productionCost);
  assert.equal(result.estimatedProfit, 0);
  assert.equal(result.actualMarginPercent, 0);
});

test('accessories use fixed, per-door, per-drawer and facade m² pricing', () => {
  // Facade = 2.0 * 2.4 = 4.8 m².
  const cost = calculateAccessoriesCost(
    ['lighting', 'soft', 'organizer', 'mirror'],
    config.accessories,
    { widthMm: 2000, heightMm: 2400, doors: 3, drawers: 2 },
  );
  assert.equal(cost, 650 + 3 * 120 + 2 * 450 + 4.8 * 1400);
});

test('changing a material price changes cost linearly, not the geometry', () => {
  const baseline = calculateEstimate(baseInput, config, materials);
  const doubled = materials.map((m) => (m.id === 'board-ldsp' ? { ...m, pricePerUnit: m.pricePerUnit * 2 } : m));
  const changed = calculateEstimate(baseInput, config, doubled);
  assert.equal(changed.boardAreaM2, baseline.boardAreaM2);
  assert.equal(changed.boardCost, baseline.boardCost * 2);
});
