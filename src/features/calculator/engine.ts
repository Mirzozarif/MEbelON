import type {
  AccessoryOption,
  CalculationResult,
  CalculatorConfig,
  CalculatorInput,
  FurnitureType,
  Material,
} from '@/types';

/**
 * MEbelON furniture cost engine.
 *
 * This is a transparent preliminary estimate for a rectangular cabinet-type product.
 * It is NOT a cutting/nesting optimiser. It reserves whole sheets using a waste
 * percentage. All assumptions are documented in docs/CALCULATOR.md and mirrored in
 * the result breakdown so the user can inspect every number.
 */

export const CALCULATOR_LIMITS = {
  minWidthMm: 200,
  maxWidthMm: 6000,
  minHeightMm: 200,
  maxHeightMm: 3200,
  minDepthMm: 100,
  maxDepthMm: 1200,
  minThicknessMm: 8,
  maxThicknessMm: 40,
  maxShelves: 30,
  maxDoors: 12,
  maxDrawers: 20,
} as const;

const DRAWER_FRONT_HEIGHT_M = 0.22;
const DRAWER_BOX_SIDE_HEIGHT_M = 0.2;

export function emptyResult(errors: string[] = []): CalculationResult {
  return {
    ok: false,
    errors,
    boardAreaM2: 0,
    boardVolumeM3: 0,
    boardAreaBreakdown: {
      sides: 0,
      topBottom: 0,
      back: 0,
      shelves: 0,
      dividers: 0,
      fronts: 0,
      drawerFronts: 0,
      drawerBoxes: 0,
    },
    sheetAreaM2: 0,
    sheetsRequired: 0,
    edgeLengthM: 0,
    boardCost: 0,
    edgeCost: 0,
    hardwareCost: 0,
    materialCost: 0,
    laborCost: 0,
    edgeLaborCost: 0,
    overheadCost: 0,
    installationCost: 0,
    productionCost: 0,
    sellingPrice: 0,
    estimatedProfit: 0,
    actualMarginPercent: 0,
  };
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isWholeNumber(value: number): boolean {
  return Number.isInteger(value);
}

export function drawerColumnsFor(input: Pick<CalculatorInput, 'doors'>): number {
  if (input.doors <= 0) return 1;
  return input.doors >= 3 ? 2 : 1;
}

/**
 * Dividers are counted only for wardrobe and kitchen carcasses: one divider is
 * added for every started pair of doors after the first pair.
 */
export function dividersFor(input: Pick<CalculatorInput, 'doors' | 'furnitureType'>): number {
  if (input.furnitureType !== 'wardrobe' && input.furnitureType !== 'kitchen') return 0;
  if (input.doors <= 0) return 0;
  return Math.max(0, Math.ceil(input.doors / 2) - 1);
}

export function calculateEstimate(
  input: CalculatorInput,
  config: CalculatorConfig,
  materials: Material[],
): CalculationResult {
  const errors: string[] = [];
  const limits = CALCULATOR_LIMITS;

  if (!isFiniteNumber(input.widthMm) || !isFiniteNumber(input.heightMm) || !isFiniteNumber(input.depthMm)) {
    errors.push('invalid_dimensions');
  } else if (
    input.widthMm < limits.minWidthMm ||
    input.widthMm > limits.maxWidthMm ||
    input.heightMm < limits.minHeightMm ||
    input.heightMm > limits.maxHeightMm ||
    input.depthMm < limits.minDepthMm ||
    input.depthMm > limits.maxDepthMm
  ) {
    errors.push('invalid_dimensions');
  }

  if (!isFiniteNumber(input.boardThicknessMm) || input.boardThicknessMm < limits.minThicknessMm || input.boardThicknessMm > limits.maxThicknessMm) {
    errors.push('invalid_thickness');
  }

  if (
    !isWholeNumber(input.shelves) ||
    !isWholeNumber(input.doors) ||
    !isWholeNumber(input.drawers) ||
    input.shelves < 0 ||
    input.shelves > limits.maxShelves ||
    input.doors < 0 ||
    input.doors > limits.maxDoors ||
    input.drawers < 0 ||
    input.drawers > limits.maxDrawers
  ) {
    errors.push('invalid_counts');
  }

  const board = materials.find((material) => material.id === input.materialId);
  if (!board) {
    errors.push('board_material_missing');
  } else if (board.kind !== 'board') {
    errors.push('board_material_kind');
  } else if (
    board.pricePerUnit < 0 ||
    board.sheetWidthMm <= 0 ||
    board.sheetHeightMm <= 0
  ) {
    errors.push('board_material_invalid');
  }

  let edge: Material | undefined;
  if (input.edgeBanding) {
    edge = materials.find((material) => material.id === input.edgeMaterialId);
    if (!edge) errors.push('edge_material_missing');
    else if (edge.kind !== 'edge') errors.push('edge_material_kind');
    else if (edge.pricePerUnit < 0) errors.push('edge_material_invalid');
  }

  const hardwareTier = config.hardwareTiers.find((tier) => tier.id === input.hardwareTierId);
  if (!hardwareTier) errors.push('hardware_tier_missing');

  const configNumbers: [number, number][] = [
    [config.sheetWastePercent, 100],
    [config.edgeWastePercent, 300],
    [config.laborRatePerM2, 1e9],
    [config.edgeBandingRatePerM, 1e9],
    [config.installationRatePerM2, 1e9],
    [config.installationFixed, 1e9],
    [config.manufacturingOverheadPercent, 500],
    [config.targetMarginPercent, 95],
  ];
  if (configNumbers.some(([value, max]) => !isFiniteNumber(value) || value < 0 || value > max)) {
    errors.push('invalid_config');
  }
  if (config.targetMarginPercent >= 100) errors.push('invalid_config');

  if (errors.length > 0 || !board || !hardwareTier) {
    return emptyResult(Array.from(new Set(errors)));
  }
  if (input.edgeBanding && !edge) {
    return emptyResult(['edge_material_missing']);
  }

  // Convert millimetres to metres. Geometry stays rectangular by design.
  const w = input.widthMm / 1000;
  const h = input.heightMm / 1000;
  const d = input.depthMm / 1000;

  const dividers = dividersFor(input);
  const drawerColumns = drawerColumnsFor(input);
  const drawerColumnWidth = w / drawerColumns;
  const hasFronts = input.doors > 0;

  // 1. Board area (m²), before waste.
  const breakdown = {
    // Two side panels.
    sides: 2 * h * d,
    // Top and bottom panels.
    topBottom: 2 * w * d,
    // Back panel. It is costed at the selected board price.
    back: w * h,
    // Horizontal shelves spanning the full width.
    shelves: input.shelves * w * d,
    // Vertical dividers for wardrobe/kitchen carcasses.
    dividers: dividers * h * d,
    // Door fronts: total facade area W × H for hinged or sliding doors.
    fronts: hasFronts ? w * h : 0,
    // Drawer fronts: each front is 22 cm high inside its column.
    drawerFronts: input.drawers * drawerColumnWidth * DRAWER_FRONT_HEIGHT_M,
    // Drawer boxes: bottom + two sides 20 cm high + front/back strips 20 cm high.
    drawerBoxes:
      input.drawers *
      (drawerColumnWidth * d +
        2 * d * DRAWER_BOX_SIDE_HEIGHT_M +
        2 * drawerColumnWidth * DRAWER_BOX_SIDE_HEIGHT_M),
  };

  const boardAreaM2 = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
  const boardVolumeM3 = boardAreaM2 * (input.boardThicknessMm / 1000);

  // 2. Whole-sheet requirement. No nesting is attempted.
  const sheetAreaM2 = (board.sheetWidthMm / 1000) * (board.sheetHeightMm / 1000);
  const boardConsumptionM2 = boardAreaM2 * (1 + config.sheetWastePercent / 100);
  const sheetsRequired = boardAreaM2 > 0 ? Math.ceil(boardConsumptionM2 / sheetAreaM2) : 0;
  const boardCost = sheetsRequired * sheetAreaM2 * board.pricePerUnit;

  // 3. Edge banding. Only exposed outer perimeters are counted.
  const rawEdgeLengthM = input.edgeBanding
    ? 4 * h +
      4 * w +
      input.shelves * 4 * w +
      dividers * 4 * h +
      (hasFronts ? 2 * (w + h) : 0) +
      input.drawers * 2 * (drawerColumnWidth + DRAWER_FRONT_HEIGHT_M)
    : 0;
  const edgeLengthM = rawEdgeLengthM * (1 + (input.edgeBanding ? config.edgeWastePercent / 100 : 0));
  const edgeCost = input.edgeBanding && edge ? edgeLengthM * edge.pricePerUnit : 0;

  // 4. Hardware depends on the selected tier.
  const hardwareCost =
    input.doors * hardwareTier.perDoor +
    input.drawers * hardwareTier.perDrawer +
    input.shelves * hardwareTier.perShelf;

  const materialCost = boardCost + edgeCost + hardwareCost;

  // 5. Labour and overheads.
  const laborCost = boardAreaM2 * config.laborRatePerM2;
  const edgeLaborCost = edgeLengthM * config.edgeBandingRatePerM;
  const overheadBase = materialCost + laborCost + edgeLaborCost;
  const overheadCost = overheadBase * (config.manufacturingOverheadPercent / 100);
  const installationCost = boardAreaM2 * config.installationRatePerM2 + config.installationFixed;

  const productionCost = materialCost + laborCost + edgeLaborCost + overheadCost + installationCost;

  // 6. Target margin is a share of the selling price, not a markup on cost.
  const sellingPrice = productionCost / (1 - config.targetMarginPercent / 100);
  const estimatedProfit = sellingPrice - productionCost;
  const actualMarginPercent = sellingPrice > 0 ? (estimatedProfit / sellingPrice) * 100 : 0;

  return {
    ok: true,
    errors: [],
    boardAreaM2: roundMoney(boardAreaM2),
    boardVolumeM3: Math.round(boardVolumeM3 * 10000) / 10000,
    boardAreaBreakdown: {
      sides: roundMoney(breakdown.sides),
      topBottom: roundMoney(breakdown.topBottom),
      back: roundMoney(breakdown.back),
      shelves: roundMoney(breakdown.shelves),
      dividers: roundMoney(breakdown.dividers),
      fronts: roundMoney(breakdown.fronts),
      drawerFronts: roundMoney(breakdown.drawerFronts),
      drawerBoxes: roundMoney(breakdown.drawerBoxes),
    },
    sheetAreaM2: Math.round(sheetAreaM2 * 10000) / 10000,
    sheetsRequired,
    edgeLengthM: roundMoney(edgeLengthM),
    boardCost: roundMoney(boardCost),
    edgeCost: roundMoney(edgeCost),
    hardwareCost: roundMoney(hardwareCost),
    materialCost: roundMoney(materialCost),
    laborCost: roundMoney(laborCost),
    edgeLaborCost: roundMoney(edgeLaborCost),
    overheadCost: roundMoney(overheadCost),
    installationCost: roundMoney(installationCost),
    productionCost: roundMoney(productionCost),
    sellingPrice: roundMoney(sellingPrice),
    estimatedProfit: roundMoney(estimatedProfit),
    actualMarginPercent: Math.round(actualMarginPercent * 10) / 10,
  };
}

/**
 * Price add-ons selected in the custom furniture builder.
 * `per_m2` is applied to the front facade area (W × H), not to all board area.
 */
export function calculateAccessoriesCost(
  selectedIds: string[],
  accessories: AccessoryOption[],
  input: Pick<CalculatorInput, 'widthMm' | 'heightMm' | 'doors' | 'drawers'>,
): number {
  const frontAreaM2 = (input.widthMm / 1000) * (input.heightMm / 1000);
  const total = accessories
    .filter((accessory) => selectedIds.includes(accessory.id))
    .reduce((sum, accessory) => {
      switch (accessory.unit) {
        case 'per_door':
          return sum + accessory.price * input.doors;
        case 'per_drawer':
          return sum + accessory.price * input.drawers;
        case 'per_m2':
          return sum + accessory.price * frontAreaM2;
        case 'fixed':
        default:
          return sum + accessory.price;
      }
    }, 0);
  return roundMoney(total);
}

export function furnitureTypeUsesDoors(type: FurnitureType): boolean {
  return type !== 'shelving';
}
