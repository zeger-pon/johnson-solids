import { describe, expect, it } from 'vitest';

import { buildSvgPosterLayout, defaultPosterLayoutItemCount, defaultPosterLayoutPresetId, getExportPaperGroupsForLayout, getExportPapersForLayout, getPosterLayoutCalibrationReport, getPosterLayoutPreset, posterLayoutPresets, svgPosterCardLayout } from '../src/utils/posterLayout';

describe('posterLayout presets', () => {
  it('keeps an explicit default preset independent of dropdown ordering', () => {
    const defaultPreset = getPosterLayoutPreset(defaultPosterLayoutPresetId);

    expect(defaultPosterLayoutPresetId).toBe('arch-portrait');
    expect(defaultPreset.label).toBe('Arch Portrait (US)');
  });

  it('exposes the requested generic ratio presets', () => {
    const presetIds = posterLayoutPresets.map((preset) => preset.id);

    expect(presetIds).toEqual(expect.arrayContaining([
      'ratio-1-1',
      'ratio-1-2',
      'ratio-2-1',
      'ratio-2-3',
      'ratio-3-4',
      'ratio-4-3',
      'ratio-16-9',
    ]));
  });

  it('keeps the tuned generic landscape ratios at their calibrated column counts', () => {
    expect(getPosterLayoutPreset('ratio-4-3').columnCount).toBe(18);
    expect(getPosterLayoutPreset('ratio-16-9').columnCount).toBe(21);
  });

  it('keeps the tuned generic portrait ratios at their calibrated column counts', () => {
    expect(getPosterLayoutPreset('ratio-1-1').columnCount).toBe(15);
    expect(getPosterLayoutPreset('ratio-1-2').columnCount).toBe(11);
    expect(getPosterLayoutPreset('ratio-2-3').columnCount).toBe(12);
    expect(getPosterLayoutPreset('ratio-3-4').columnCount).toBe(13);
  });

  it('derives the checked-in preset counts from the shared calibration helper', () => {
    const calibrationById = new Map(
      getPosterLayoutCalibrationReport(defaultPosterLayoutItemCount).map((entry) => [entry.id, entry.calibration]),
    );

    expect(calibrationById.get('ratio-1-1')).toMatchObject({
      recommendedColumnCount: 15,
      columnCountAdjustment: 0,
      columnCount: 15,
    });
    expect(calibrationById.get('iso-landscape')).toMatchObject({
      recommendedColumnCount: 18,
      columnCountAdjustment: 2,
      columnCount: 20,
    });
    expect(calibrationById.get('ratio-16-9')).toMatchObject({
      recommendedColumnCount: 19,
      columnCountAdjustment: 2,
      columnCount: 21,
    });
  });

  it('keeps generic ratio layouts on Original SVG only', () => {
    const exportPresetIds = getExportPapersForLayout('ratio-1-1').map((preset) => preset.id);

    expect(exportPresetIds).toEqual(['original']);
  });

  it('groups generic ratio exports under current poster bounds only', () => {
    const exportGroups = getExportPaperGroupsForLayout('ratio-1-1');

    expect(exportGroups).toHaveLength(1);
    expect(exportGroups[0].id).toBe('original');
    expect(exportGroups[0].presets.map((preset) => preset.id)).toEqual(['original']);
  });

  it('keeps regional paper presets for named paper-family layouts', () => {
    const exportPresetIds = getExportPapersForLayout('iso-landscape').map((preset) => preset.id);

    expect(exportPresetIds).toEqual([
      'original',
      'a0-landscape',
      'a1-landscape',
      'a2-landscape',
      'a3-landscape',
      'a4-landscape',
    ]);
  });

  it('groups named paper-family exports into current bounds and matching sizes', () => {
    const exportGroups = getExportPaperGroupsForLayout('iso-landscape');

    expect(exportGroups.map((group) => group.id)).toEqual(['original', 'a-series-landscape']);
    expect(exportGroups[0].presets.map((preset) => preset.id)).toEqual(['original']);
    expect(exportGroups[1].presets.map((preset) => preset.id)).toEqual([
      'a0-landscape',
      'a1-landscape',
      'a2-landscape',
      'a3-landscape',
      'a4-landscape',
    ]);
  });

  it('measures SVG poster bounds from the occupied card span', () => {
    const layout = buildSvgPosterLayout(defaultPosterLayoutItemCount, defaultPosterLayoutPresetId);

    expect(layout.width).toBe((layout.cols - 1) * svgPosterCardLayout.spacingX + svgPosterCardLayout.cardWidth);
    expect(layout.height).toBe((layout.rows - 1) * svgPosterCardLayout.spacingY + svgPosterCardLayout.cardHeight);
  });
});