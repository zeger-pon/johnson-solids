export interface SvgPaperPreset {
  id: string;
  label: string;
  detail: string;
  outputWidth?: string;
  outputHeight?: string;
  fileSuffix: string;
}

export interface SvgPaperPresetGroup {
  id: string;
  label: string;
  description: string;
  presets: SvgPaperPreset[];
}

export interface PosterLayoutCalibrationResult {
  targetAspectRatio: number;
  recommendedColumnCount: number;
  columnCount: number;
  columnCountAdjustment: number;
  minColumns: number;
  maxColumns: number;
  rows: number;
  emptySlots: number;
  measuredAspectRatio: number;
  score: number;
}

export interface PosterLayoutPreset {
  id: string;
  label: string;
  description: string;
  columnCount: number;
  paperPresetGroups: SvgPaperPresetGroup[];
  paperPresets: SvgPaperPreset[];
  calibration: PosterLayoutCalibrationResult;
}

interface PosterLayoutPresetDefinition {
  id: string;
  label: string;
  description: string;
  targetAspectRatio: number;
  columnCountAdjustment?: number;
  minColumns?: number;
  maxColumns?: number;
  paperPresetGroups: SvgPaperPresetGroup[];
}

const noPaperPresetGroups: SvgPaperPresetGroup[] = [];

export const defaultPosterLayoutItemCount = 92;

export const screenPosterLayoutGeometry = {
  spacingX: 7.5,
  spacingY: 15.47,
} as const;

export const svgPosterCardLayout = {
  cardWidth: 480,
  cardHeight: 1144,
  spacingX: 560,
  spacingY: 1224,
  netCenterX: 240,
  netCenterY: 904,
  solidInsetX: 24,
  solidInsetY: 232,
  solidInsetSize: 432,
  foldoutInsetX: 24,
  foldoutInsetY: 688,
  foldoutInsetSize: 432,
} as const;

const originalSvgExportPreset: SvgPaperPreset = {
  id: 'original',
  label: 'Original SVG',
  detail: 'Uses the current poster bounds without a target paper size',
  fileSuffix: 'original',
};

const originalSvgExportPresetGroup: SvgPaperPresetGroup = {
  id: 'original',
  label: 'Current Poster Bounds',
  description: 'Export the current poster arrangement without fitting it to a named paper size.',
  presets: [originalSvgExportPreset],
};

const isoPortraitPaperPresets: SvgPaperPreset[] = [
  { id: 'a0-portrait', label: 'A0', detail: '841 × 1189 mm', outputWidth: '841mm', outputHeight: '1189mm', fileSuffix: 'a0-portrait' },
  { id: 'a1-portrait', label: 'A1', detail: '594 × 841 mm', outputWidth: '594mm', outputHeight: '841mm', fileSuffix: 'a1-portrait' },
  { id: 'a2-portrait', label: 'A2', detail: '420 × 594 mm', outputWidth: '420mm', outputHeight: '594mm', fileSuffix: 'a2-portrait' },
  { id: 'a3-portrait', label: 'A3', detail: '297 × 420 mm', outputWidth: '297mm', outputHeight: '420mm', fileSuffix: 'a3-portrait' },
  { id: 'a4-portrait', label: 'A4', detail: '210 × 297 mm', outputWidth: '210mm', outputHeight: '297mm', fileSuffix: 'a4-portrait' },
];

const isoPortraitPaperPresetGroup: SvgPaperPresetGroup = {
  id: 'a-series-portrait',
  label: 'A-Series Portrait Sizes',
  description: 'Scale the current poster arrangement into a matching EU A-series portrait sheet.',
  presets: isoPortraitPaperPresets,
};

const isoLandscapePaperPresets: SvgPaperPreset[] = [
  { id: 'a0-landscape', label: 'A0 Landscape', detail: '1189 × 841 mm', outputWidth: '1189mm', outputHeight: '841mm', fileSuffix: 'a0-landscape' },
  { id: 'a1-landscape', label: 'A1 Landscape', detail: '841 × 594 mm', outputWidth: '841mm', outputHeight: '594mm', fileSuffix: 'a1-landscape' },
  { id: 'a2-landscape', label: 'A2 Landscape', detail: '594 × 420 mm', outputWidth: '594mm', outputHeight: '420mm', fileSuffix: 'a2-landscape' },
  { id: 'a3-landscape', label: 'A3 Landscape', detail: '420 × 297 mm', outputWidth: '420mm', outputHeight: '297mm', fileSuffix: 'a3-landscape' },
  { id: 'a4-landscape', label: 'A4 Landscape', detail: '297 × 210 mm', outputWidth: '297mm', outputHeight: '210mm', fileSuffix: 'a4-landscape' },
];

const isoLandscapePaperPresetGroup: SvgPaperPresetGroup = {
  id: 'a-series-landscape',
  label: 'A-Series Landscape Sizes',
  description: 'Scale the current poster arrangement into a matching EU A-series landscape sheet.',
  presets: isoLandscapePaperPresets,
};

const archPortraitPaperPresets: SvgPaperPreset[] = [
  { id: 'arch-d-portrait', label: 'Arch D', detail: '24 × 36 in', outputWidth: '24in', outputHeight: '36in', fileSuffix: 'arch-d-portrait' },
  { id: 'arch-e-portrait', label: 'Arch E', detail: '36 × 48 in', outputWidth: '36in', outputHeight: '48in', fileSuffix: 'arch-e-portrait' },
];

const archPortraitPaperPresetGroup: SvgPaperPresetGroup = {
  id: 'arch-portrait',
  label: 'Arch Portrait Sizes',
  description: 'Scale the current poster arrangement into a matching US architectural portrait sheet.',
  presets: archPortraitPaperPresets,
};

const archLandscapePaperPresets: SvgPaperPreset[] = [
  { id: 'arch-d-landscape', label: 'Arch D Landscape', detail: '36 × 24 in', outputWidth: '36in', outputHeight: '24in', fileSuffix: 'arch-d-landscape' },
  { id: 'arch-e-landscape', label: 'Arch E Landscape', detail: '48 × 36 in', outputWidth: '48in', outputHeight: '36in', fileSuffix: 'arch-e-landscape' },
];

const archLandscapePaperPresetGroup: SvgPaperPresetGroup = {
  id: 'arch-landscape',
  label: 'Arch Landscape Sizes',
  description: 'Scale the current poster arrangement into a matching US architectural landscape sheet.',
  presets: archLandscapePaperPresets,
};

function flattenPaperPresetGroups(paperPresetGroups: SvgPaperPresetGroup[]) {
  return paperPresetGroups.flatMap((group) => group.presets);
}

const posterLayoutPresetDefinitions: PosterLayoutPresetDefinition[] = [
  {
    id: 'arch-portrait',
    label: 'Arch Portrait (US)',
    description: 'Tall poster arrangement tuned for US architectural portrait sheets.',
    targetAspectRatio: 2 / 3,
    paperPresetGroups: [archPortraitPaperPresetGroup],
  },
  {
    id: 'iso-portrait',
    label: 'A-Series Portrait (EU)',
    description: 'Portrait arrangement tuned for EU A-series portrait paper sizes.',
    targetAspectRatio: 1 / Math.sqrt(2),
    columnCountAdjustment: 1,
    paperPresetGroups: [isoPortraitPaperPresetGroup],
  },
  {
    id: 'iso-landscape',
    label: 'A-Series Landscape (EU)',
    description: 'Wide arrangement tuned for EU A-series landscape paper sizes.',
    targetAspectRatio: Math.sqrt(2),
    columnCountAdjustment: 2,
    paperPresetGroups: [isoLandscapePaperPresetGroup],
  },
  {
    id: 'arch-landscape',
    label: 'Arch Landscape (US)',
    description: 'Extra-wide arrangement tuned for US architectural landscape sheets.',
    targetAspectRatio: 3 / 2,
    columnCountAdjustment: 1,
    paperPresetGroups: [archLandscapePaperPresetGroup],
  },
  {
    id: 'ratio-1-1',
    label: '1:1 Square',
    description: 'Balanced square-style poster layout with no tied paper family.',
    targetAspectRatio: 1,
    paperPresetGroups: noPaperPresetGroups,
  },
  {
    id: 'ratio-1-2',
    label: '1:2 Portrait',
    description: 'Very tall portrait ratio for narrow poster compositions.',
    targetAspectRatio: 1 / 2,
    columnCountAdjustment: 1,
    paperPresetGroups: noPaperPresetGroups,
  },
  {
    id: 'ratio-2-1',
    label: '2:1 Panorama',
    description: 'Very wide landscape ratio for panoramic poster compositions.',
    targetAspectRatio: 2,
    paperPresetGroups: noPaperPresetGroups,
  },
  {
    id: 'ratio-2-3',
    label: '2:3 Portrait',
    description: 'Classic tall print ratio with no tied paper family.',
    targetAspectRatio: 2 / 3,
    paperPresetGroups: noPaperPresetGroups,
  },
  {
    id: 'ratio-3-4',
    label: '3:4 Portrait',
    description: 'Common portrait ratio between classic print and A-series layouts.',
    targetAspectRatio: 3 / 4,
    paperPresetGroups: noPaperPresetGroups,
  },
  {
    id: 'ratio-4-3',
    label: '4:3 Landscape',
    description: 'Classic landscape ratio with no tied paper family.',
    targetAspectRatio: 4 / 3,
    columnCountAdjustment: 1,
    paperPresetGroups: noPaperPresetGroups,
  },
  {
    id: 'ratio-16-9',
    label: '16:9 Landscape',
    description: 'Wide-screen landscape ratio with no tied paper family.',
    targetAspectRatio: 16 / 9,
    columnCountAdjustment: 2,
    paperPresetGroups: noPaperPresetGroups,
  },
];

export const defaultPosterLayoutPresetId = 'arch-portrait';

const fallbackMinColumns = 8;
const fallbackMaxColumns = 24;
const emptySlotPenaltyWeight = 0.004;

function clampColumnCount(columnCount: number, minColumns: number, maxColumns: number) {
  return Math.max(minColumns, Math.min(maxColumns, columnCount));
}

function measurePosterAspectRatio(totalItems: number, columnCount: number) {
  const rows = Math.ceil(totalItems / columnCount);
  const width = columnCount * svgPosterCardLayout.spacingX;
  const height = rows * svgPosterCardLayout.spacingY;
  const emptySlots = columnCount * rows - totalItems;

  return {
    rows,
    emptySlots,
    measuredAspectRatio: width / height,
  };
}

export function calibratePosterLayoutColumns(totalItems: number, preset: Pick<PosterLayoutPresetDefinition, 'targetAspectRatio' | 'columnCountAdjustment' | 'minColumns' | 'maxColumns'>): PosterLayoutCalibrationResult {
  const minColumns = Math.max(1, Math.min(preset.minColumns ?? fallbackMinColumns, totalItems));
  const maxColumns = Math.max(minColumns, Math.min(preset.maxColumns ?? fallbackMaxColumns, totalItems));

  let bestRecommendation: PosterLayoutCalibrationResult | null = null;

  for (let columnCount = minColumns; columnCount <= maxColumns; columnCount += 1) {
    const measurement = measurePosterAspectRatio(totalItems, columnCount);
    const score = Math.abs(Math.log(measurement.measuredAspectRatio / preset.targetAspectRatio))
      + measurement.emptySlots * emptySlotPenaltyWeight;

    const candidate: PosterLayoutCalibrationResult = {
      targetAspectRatio: preset.targetAspectRatio,
      recommendedColumnCount: columnCount,
      columnCount,
      columnCountAdjustment: preset.columnCountAdjustment ?? 0,
      minColumns,
      maxColumns,
      rows: measurement.rows,
      emptySlots: measurement.emptySlots,
      measuredAspectRatio: measurement.measuredAspectRatio,
      score,
    };

    if (!bestRecommendation || candidate.score < bestRecommendation.score) {
      bestRecommendation = candidate;
    }
  }

  const recommendedColumnCount = bestRecommendation?.recommendedColumnCount ?? minColumns;
  const columnCountAdjustment = preset.columnCountAdjustment ?? 0;
  const columnCount = clampColumnCount(recommendedColumnCount + columnCountAdjustment, minColumns, maxColumns);
  const finalMeasurement = measurePosterAspectRatio(totalItems, columnCount);

  return {
    targetAspectRatio: preset.targetAspectRatio,
    recommendedColumnCount,
    columnCount,
    columnCountAdjustment,
    minColumns,
    maxColumns,
    rows: finalMeasurement.rows,
    emptySlots: finalMeasurement.emptySlots,
    measuredAspectRatio: finalMeasurement.measuredAspectRatio,
    score: bestRecommendation?.score ?? 0,
  };
}

export function getPosterLayoutCalibrationReport(totalItems: number = defaultPosterLayoutItemCount) {
  return posterLayoutPresetDefinitions.map((preset) => ({
    id: preset.id,
    label: preset.label,
    calibration: calibratePosterLayoutColumns(totalItems, preset),
  }));
}

export const posterLayoutPresets: PosterLayoutPreset[] = posterLayoutPresetDefinitions.map((preset) => {
  const calibration = calibratePosterLayoutColumns(defaultPosterLayoutItemCount, preset);

  return {
    id: preset.id,
    label: preset.label,
    description: preset.description,
    columnCount: calibration.columnCount,
    paperPresetGroups: preset.paperPresetGroups,
    paperPresets: flattenPaperPresetGroups(preset.paperPresetGroups),
    calibration,
  };
});

const fallbackPosterLayoutPreset = posterLayoutPresets.find((preset) => preset.id === defaultPosterLayoutPresetId) || posterLayoutPresets[0];

export function getPosterLayoutPreset(layoutPresetId?: string) {
  return posterLayoutPresets.find((preset) => preset.id === layoutPresetId) || fallbackPosterLayoutPreset;
}

export function getExportPapersForLayout(layoutPresetId?: string) {
  return flattenPaperPresetGroups(getExportPaperGroupsForLayout(layoutPresetId));
}

export function getExportPaperGroupsForLayout(layoutPresetId?: string) {
  return [originalSvgExportPresetGroup, ...getPosterLayoutPreset(layoutPresetId).paperPresetGroups];
}

export function buildScreenPosterLayout(totalItems: number, layoutPresetId?: string) {
  const preset = getPosterLayoutPreset(layoutPresetId);
  const cols = preset.columnCount;
  const rows = Math.ceil(totalItems / cols);

  return {
    preset,
    cols,
    rows,
    spacingX: screenPosterLayoutGeometry.spacingX,
    spacingY: screenPosterLayoutGeometry.spacingY,
    offsetY: ((rows - 1) * screenPosterLayoutGeometry.spacingY) / 2,
  };
}

export function buildSvgPosterLayout(totalItems: number, layoutPresetId?: string) {
  const preset = getPosterLayoutPreset(layoutPresetId);
  const cols = preset.columnCount;
  const rows = Math.ceil(totalItems / cols);
  const width = (cols - 1) * svgPosterCardLayout.spacingX + svgPosterCardLayout.cardWidth;
  const height = (rows - 1) * svgPosterCardLayout.spacingY + svgPosterCardLayout.cardHeight;

  return {
    preset,
    cols,
    rows,
    cardWidth: svgPosterCardLayout.cardWidth,
    cardHeight: svgPosterCardLayout.cardHeight,
    spacingX: svgPosterCardLayout.spacingX,
    spacingY: svgPosterCardLayout.spacingY,
    width,
    height,
  };
}