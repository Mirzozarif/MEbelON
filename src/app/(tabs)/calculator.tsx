import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SelectField, Stepper, TextField, ToggleRow, type SelectOption } from '@/components/ui/Form';
import { Badge, GlassButton, GlassIconButton, GlassSurface, PressableScale, SectionHeader } from '@/components/ui/Glass';
import { InlineNotice, LargeTitle, Screen } from '@/components/ui/Layout';
import { ConfirmModal, DialogShell } from '@/components/ui/Modal';
import { useApp } from '@/context/AppContext';
import { calculateEstimate } from '@/features/calculator/engine';
import { buildDocumentHtml, type PdfRow } from '@/features/calculator/pdf';
import { errorKey, furnitureTypeKey } from '@/i18n';
import { fonts, spacing } from '@/theme';
import type { CalculationRecord, CalculatorInput, FurnitureType, HardwareTierId } from '@/types';
import { formatDate, formatMoney, formatNumber } from '@/utils/format';
import { newId } from '@/utils/id';
import { exportHtmlToPdf, shareTextMessage } from '@/utils/share';
import { localize } from '@/utils/text';

const num = (value: string): number => {
  const parsed = Number(value.replace(',', '.').trim());
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function CalculatorScreen() {
  const { theme, t, language, data, user, isStaff, repo, refresh, notify } = useApp();

  const activeMaterials = useMemo(() => data.materials.filter((item) => item.isActive), [data.materials]);
  const boards = useMemo(() => activeMaterials.filter((item) => item.kind === 'board'), [activeMaterials]);
  const edges = useMemo(() => activeMaterials.filter((item) => item.kind === 'edge'), [activeMaterials]);
  const tiers = data.calculatorConfig.hardwareTiers;

  const [type, setType] = useState<FurnitureType>('wardrobe');
  const [height, setHeight] = useState('2400');
  const [width, setWidth] = useState('2000');
  const [depth, setDepth] = useState('600');
  const [thickness, setThickness] = useState('16');
  const [shelves, setShelves] = useState(4);
  const [doors, setDoors] = useState(3);
  const [drawers, setDrawers] = useState(0);
  const [materialId, setMaterialId] = useState(boards[0]?.id ?? '');
  const [edgeMaterialId, setEdgeMaterialId] = useState(edges[0]?.id ?? '');
  const [hardwareTierId, setHardwareTierId] = useState<string>(tiers.find((item) => item.id === 'standard')?.id ?? tiers[0]?.id ?? 'standard');
  const [edgeBanding, setEdgeBanding] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [nameModal, setNameModal] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [convertModal, setConvertModal] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [convertError, setConvertError] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CalculationRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const input: CalculatorInput = useMemo(
    () => ({
      furnitureType: type,
      heightMm: num(height),
      widthMm: num(width),
      depthMm: num(depth),
      boardThicknessMm: num(thickness),
      shelves,
      doors,
      drawers,
      materialId,
      edgeMaterialId,
      hardwareTierId: hardwareTierId as HardwareTierId,
      edgeBanding,
    }),
    [type, height, width, depth, thickness, shelves, doors, drawers, materialId, edgeMaterialId, hardwareTierId, edgeBanding],
  );

  const result = useMemo(() => calculateEstimate(input, data.calculatorConfig, data.materials), [input, data.calculatorConfig, data.materials]);

  const editingRecord = editingId ? data.calculations.find((item) => item.id === editingId) : undefined;
  const selectedMaterial = activeMaterials.find((item) => item.id === materialId);
  const selectedEdge = activeMaterials.find((item) => item.id === edgeMaterialId);
  const selectedTier = tiers.find((item) => item.id === hardwareTierId);
  const autoName = `${t(furnitureTypeKey(type))} ${width}×${height}×${depth}`;

  const typeOptions: SelectOption[] = useMemo(
    () => (['wardrobe', 'kitchen', 'cabinet', 'shelving', 'desk'] as FurnitureType[]).map((value) => ({ value, label: t(furnitureTypeKey(value)) })),
    [t],
  );
  const boardOptions: SelectOption[] = boards.map((item) => ({
    value: item.id,
    label: localize(item.name, language),
    subtitle: `${formatMoney(item.pricePerUnit, language)} / ${t('unit.m2')} · ${item.sheetWidthMm}×${item.sheetHeightMm} ${t('unit.mm')}`,
    color: item.colorHex,
  }));
  const edgeOptions: SelectOption[] = edges.map((item) => ({
    value: item.id,
    label: localize(item.name, language),
    subtitle: `${formatMoney(item.pricePerUnit, language)} / ${t('unit.m')}`,
    color: item.colorHex,
  }));
  const tierOptions: SelectOption[] = tiers.map((item) => ({
    value: item.id,
    label: localize(item.name, language),
    subtitle: `${t('config.perDoor')} ${formatMoney(item.perDoor, language)} · ${t('config.perDrawer')} ${formatMoney(item.perDrawer, language)}`,
  }));

  const ensureAuth = (): boolean => {
    if (user) return true;
    router.push({ pathname: '/sign-in', params: { next: '/calculator' } });
    return false;
  };

  const loadRecord = (record: CalculationRecord) => {
    const value = record.input;
    setType(value.furnitureType);
    setHeight(String(value.heightMm));
    setWidth(String(value.widthMm));
    setDepth(String(value.depthMm));
    setThickness(String(value.boardThicknessMm));
    setShelves(value.shelves);
    setDoors(value.doors);
    setDrawers(value.drawers);
    setMaterialId(value.materialId);
    setEdgeMaterialId(value.edgeMaterialId);
    setHardwareTierId(value.hardwareTierId);
    setEdgeBanding(value.edgeBanding);
    setEditingId(record.id);
    notify(t('calc.editing', { name: record.name }), 'info');
  };

  const resetForm = () => {
    setType('wardrobe');
    setHeight('2400');
    setWidth('2000');
    setDepth('600');
    setThickness('16');
    setShelves(4);
    setDoors(3);
    setDrawers(0);
    setMaterialId(boards[0]?.id ?? '');
    setEdgeMaterialId(edges[0]?.id ?? '');
    setHardwareTierId(tiers.find((item) => item.id === 'standard')?.id ?? tiers[0]?.id ?? 'standard');
    setEdgeBanding(true);
    setEditingId(null);
  };

  const openSave = () => {
    if (!ensureAuth()) return;
    setNameDraft(editingRecord?.name ?? autoName);
    setNameError(null);
    setNameModal(true);
  };

  const saveRecord = async () => {
    if (!user || !repo) return;
    const name = nameDraft.trim();
    if (!name) {
      setNameError(t('common.requiredFields'));
      return;
    }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const record: CalculationRecord = {
        id: editingRecord?.id ?? newId(),
        userId: user.id,
        name,
        input,
        result,
        note: editingRecord?.note ?? '',
        createdAt: editingRecord?.createdAt ?? now,
        updatedAt: now,
      };
      const saved = await repo.saveCalculation(record);
      await refresh();
      setEditingId(saved.id);
      setNameModal(false);
      notify(t('calc.saved'));
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const duplicateRecord = async (record: CalculationRecord) => {
    if (!user || !repo || !ensureAuth()) return;
    setBusyAction(`dup-${record.id}`);
    try {
      const now = new Date().toISOString();
      await repo.saveCalculation({
        ...record,
        id: newId(),
        userId: user.id,
        name: `${record.name} · ${t('calc.duplicate')}`,
        createdAt: now,
        updatedAt: now,
      });
      await refresh();
      notify(t('calc.saved'));
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !repo) return;
    setDeleting(true);
    try {
      await repo.deleteCalculation(deleteTarget.id);
      if (editingId === deleteTarget.id) setEditingId(null);
      await refresh();
      notify(t('common.deleted'));
      setDeleteTarget(null);
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const shareCurrent = async () => {
    if (!result.ok) {
      notify(t('calc.unavailable'), 'error');
      return;
    }
    setBusyAction('share');
    try {
      const message = t('calc.shareText', {
        name: editingRecord?.name ?? autoName,
        cost: formatMoney(result.productionCost, language),
        price: formatMoney(result.sellingPrice, language),
      });
      const status = await shareTextMessage(t('calc.title'), message);
      if (status === 'copied') notify(t('common.copied'));
      else if (status === 'unavailable') notify(t('common.errorGeneric'), 'error');
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const exportPdf = async () => {
    if (!result.ok) {
      notify(t('calc.unavailable'), 'error');
      return;
    }
    setBusyAction('pdf');
    try {
      const rows: PdfRow[] = [
        { label: t('calc.type'), value: t(furnitureTypeKey(type)) },
        { label: t('calc.dimensions'), value: `${width} × ${height} × ${depth} ${t('unit.mm')}` },
        { label: t('calc.thickness'), value: `${thickness} ${t('unit.mm')}` },
        { label: t('calc.boardMaterial'), value: selectedMaterial ? localize(selectedMaterial.name, language) : '—' },
        { label: t('calc.edgeMaterial'), value: edgeBanding && selectedEdge ? localize(selectedEdge.name, language) : '—' },
        { label: t('calc.hardware'), value: selectedTier ? localize(selectedTier.name, language) : '—' },
        { label: `${t('calc.shelves')} / ${t('calc.doors')} / ${t('calc.drawers')}`, value: `${shelves} / ${doors} / ${drawers}` },
      ];
      const resultRows: PdfRow[] = [
        { label: t('calc.boardArea'), value: `${formatNumber(result.boardAreaM2, language)} ${t('unit.m2')}` },
        { label: t('calc.sheets'), value: String(result.sheetsRequired) },
        { label: t('calc.edgeLength'), value: `${formatNumber(result.edgeLengthM, language)} ${t('unit.m')}` },
        { label: t('calc.boardCost'), value: formatMoney(result.boardCost, language) },
        { label: t('calc.edgeCost'), value: formatMoney(result.edgeCost, language) },
        { label: t('calc.hardwareCost'), value: formatMoney(result.hardwareCost, language) },
        { label: t('calc.laborCost'), value: formatMoney(result.laborCost, language) },
        { label: t('calc.edgeLabor'), value: formatMoney(result.edgeLaborCost, language) },
        { label: t('calc.overheadCost'), value: formatMoney(result.overheadCost, language) },
        { label: t('calc.installationCost'), value: formatMoney(result.installationCost, language) },
        { label: t('calc.productionCost'), value: formatMoney(result.productionCost, language), strong: true },
        { label: t('calc.sellingPrice'), value: formatMoney(result.sellingPrice, language), strong: true },
        { label: `${t('calc.profit')} (${t('calc.margin', { percent: formatNumber(result.actualMarginPercent, language, 1) })})`, value: formatMoney(result.estimatedProfit, language) },
      ];
      const html = buildDocumentHtml({
        brand: data.settings.brandName || t('app.brand'),
        title: editingRecord?.name ?? autoName,
        subtitle: `${t('calc.title')} · MEbelON`,
        meta: `${formatDate(new Date().toISOString(), language, true)}${selectedMaterial ? ` · ${localize(selectedMaterial.name, language)}` : ''}`,
        sections: [
          { title: t('calc.params'), rows },
          { title: t('calc.result'), rows: resultRows },
        ],
        footer: t('calc.estimateDisclaimer'),
      });
      const status = await exportHtmlToPdf(html);
      if (status === 'unavailable') notify(t('common.errorGeneric'), 'error');
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const openConvert = () => {
    if (!ensureAuth()) return;
    if (!isStaff) {
      notify(t('admin.notAuthorized'), 'error');
      return;
    }
    if (!result.ok) {
      notify(t('calc.unavailable'), 'error');
      return;
    }
    setConvertError(null);
    setConvertModal(true);
  };

  const convertToOrder = async () => {
    if (!user || !repo) return;
    if (!customerName.trim() || !customerPhone.trim()) {
      setConvertError(t('common.requiredFields'));
      return;
    }
    setConverting(true);
    setConvertError(null);
    try {
      const order = await repo.createOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        description: `${editingRecord?.name ?? autoName}${selectedMaterial ? `, ${localize(selectedMaterial.name, language)}` : ''}`,
        categoryId: null,
        productId: null,
        measurements: {
          widthCm: Math.round((num(width) / 10) * 10) / 10,
          heightCm: Math.round((num(height) / 10) * 10) / 10,
          depthCm: Math.round((num(depth) / 10) * 10) / 10,
        },
        specs: {
          materialId,
          materialName: selectedMaterial ? localize(selectedMaterial.name, language) : undefined,
          hardwareTierId,
          requirements: editingRecord?.name ?? autoName,
          calculatorResult: result,
        },
        estimatedPrice: result.sellingPrice,
        source: 'calculator',
        comments: editingRecord?.note ?? '',
      });
      await refresh();
      setConvertModal(false);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      notify(t('calc.converted', { number: order.orderNumber }));
      router.push({ pathname: '/order/[id]', params: { id: order.id } });
    } catch {
      setConvertError(t('common.errorGeneric'));
    } finally {
      setConverting(false);
    }
  };

  const summaryRow = (label: string, value: string, strong = false) => (
    <View style={styles.resultRow}>
      <Text style={[styles.resultLabel, { color: strong ? theme.text : theme.textSecondary }, strong && { fontFamily: fonts.semibold }]}>{label}</Text>
      <Text style={[styles.resultValue, { color: theme.text }, strong && { fontFamily: fonts.bold, fontSize: 14.5 }]}>{value}</Text>
    </View>
  );

  return (
    <Screen bottomPadding={28}>
      <LargeTitle title={t('calc.title')} subtitle={t('calc.subtitle')} />

      {editingRecord ? (
        <InlineNotice icon="create-outline" text={t('calc.editing', { name: editingRecord.name })} />
      ) : null}

      {/* Parameters */}
      <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>{t('calc.params')}</Text>
        <SelectField label={t('calc.type')} value={type} options={typeOptions} onChange={(value) => setType(value as FurnitureType)} />
        <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>{t('calc.dimensions')}</Text>
        <View style={styles.row3}>
          <TextField label={t('calc.height')} value={height} onChangeText={setHeight} keyboardType="decimal-pad" inputStyle={styles.numInput} />
          <TextField label={t('calc.width')} value={width} onChangeText={setWidth} keyboardType="decimal-pad" inputStyle={styles.numInput} />
          <TextField label={t('calc.depth')} value={depth} onChangeText={setDepth} keyboardType="decimal-pad" inputStyle={styles.numInput} />
        </View>
        <TextField label={t('calc.thickness')} value={thickness} onChangeText={setThickness} keyboardType="decimal-pad" inputStyle={{ maxWidth: 160 }} />
      </GlassSurface>

      {/* Materials and hardware */}
      <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>{t('calc.materials')}</Text>
        {boards.length > 0 ? (
          <SelectField
            label={t('calc.boardMaterial')}
            value={materialId}
            options={boardOptions}
            onChange={(value) => {
              setMaterialId(value);
              const found = boards.find((item) => item.id === value);
              if (found?.thicknessMm) setThickness(String(found.thicknessMm));
            }}
          />
        ) : (
          <InlineNotice icon="alert-circle-outline" text={t('form.noMaterials')} tone="warning" />
        )}
        <ToggleRow label={t('calc.edgeBanding')} description={edgeBanding ? t('calc.edgeOn') : t('calc.edgeOff')} value={edgeBanding} onValueChange={setEdgeBanding} />
        {edgeBanding ? (
          edges.length > 0 ? (
            <SelectField label={t('calc.edgeMaterial')} value={edgeMaterialId} options={edgeOptions} onChange={setEdgeMaterialId} />
          ) : (
            <InlineNotice icon="alert-circle-outline" text={t('calc.noEdgeMaterial')} tone="warning" />
          )
        ) : null}
        <SelectField label={t('calc.hardware')} value={hardwareTierId} options={tierOptions} onChange={setHardwareTierId} placeholder={t('common.select')} />
      </GlassSurface>

      {/* Layout */}
      <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>{t('builder.counts')}</Text>
        <Stepper label={t('calc.shelves')} value={shelves} onChange={setShelves} min={0} max={30} />
        <Stepper label={t('calc.doors')} value={doors} onChange={setDoors} min={0} max={12} />
        <Stepper label={t('calc.drawers')} value={drawers} onChange={setDrawers} min={0} max={20} />
      </GlassSurface>

      {/* Result */}
      <GlassSurface style={styles.resultCard} elevated contentStyle={styles.resultContent}>
        <View style={styles.resultHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.resultKicker, { color: theme.primary }]}>{t('calc.result').toUpperCase()}</Text>
            {result.ok ? (
              <Text style={[styles.priceBig, { color: theme.text }]}>{formatMoney(result.sellingPrice, language)}</Text>
            ) : (
              <Text style={[styles.priceUnavailable, { color: theme.danger }]}>{t('calc.unavailable')}</Text>
            )}
          </View>
          {result.ok ? <Badge label={t('calc.margin', { percent: formatNumber(result.actualMarginPercent, language, 1) })} tone="success" /> : null}
        </View>

        {result.ok ? (
          <>
            <View style={{ gap: 7 }}>
              {summaryRow(t('calc.boardArea'), `${formatNumber(result.boardAreaM2, language)} ${t('unit.m2')}`)}
              <Text style={[styles.sheetNote, { color: theme.textTertiary }]}>
                {t('calc.sheetNote', {
                  w: selectedMaterial?.sheetWidthMm ?? 0,
                  h: selectedMaterial?.sheetHeightMm ?? 0,
                  area: formatNumber(result.sheetAreaM2, language, 3),
                  waste: data.calculatorConfig.sheetWastePercent,
                })}
              </Text>
              {summaryRow(t('calc.sheets'), String(result.sheetsRequired))}
              {summaryRow(t('calc.edgeLength'), `${formatNumber(result.edgeLengthM, language)} ${t('unit.m')}`)}
            </View>

            <View style={[styles.divider, { backgroundColor: theme.divider }]} />
            <Text style={[styles.groupLabel, { color: theme.textTertiary }]}>{t('calc.breakdown')}</Text>
            <View style={{ gap: 7 }}>
              {summaryRow(t('calc.sides'), `${formatNumber(result.boardAreaBreakdown.sides, language)} ${t('unit.m2')}`)}
              {summaryRow(t('calc.topBottom'), `${formatNumber(result.boardAreaBreakdown.topBottom, language)} ${t('unit.m2')}`)}
              {summaryRow(t('calc.back'), `${formatNumber(result.boardAreaBreakdown.back, language)} ${t('unit.m2')}`)}
              {summaryRow(t('calc.shelvesArea'), `${formatNumber(result.boardAreaBreakdown.shelves, language)} ${t('unit.m2')}`)}
              {summaryRow(t('calc.dividers'), `${formatNumber(result.boardAreaBreakdown.dividers, language)} ${t('unit.m2')}`)}
              {summaryRow(t('calc.fronts'), `${formatNumber(result.boardAreaBreakdown.fronts, language)} ${t('unit.m2')}`)}
              {summaryRow(t('calc.drawerFronts'), `${formatNumber(result.boardAreaBreakdown.drawerFronts, language)} ${t('unit.m2')}`)}
              {summaryRow(t('calc.drawerBoxes'), `${formatNumber(result.boardAreaBreakdown.drawerBoxes, language)} ${t('unit.m2')}`)}
            </View>

            <View style={[styles.divider, { backgroundColor: theme.divider }]} />
            <View style={{ gap: 7 }}>
              {summaryRow(t('calc.boardCost'), formatMoney(result.boardCost, language))}
              {summaryRow(t('calc.edgeCost'), formatMoney(result.edgeCost, language))}
              {summaryRow(t('calc.hardwareCost'), formatMoney(result.hardwareCost, language))}
              {summaryRow(t('calc.materialCost'), formatMoney(result.materialCost, language), true)}
              {summaryRow(t('calc.laborCost'), formatMoney(result.laborCost, language))}
              {summaryRow(t('calc.edgeLabor'), formatMoney(result.edgeLaborCost, language))}
              {summaryRow(t('calc.overheadCost'), formatMoney(result.overheadCost, language))}
              {summaryRow(t('calc.installationCost'), formatMoney(result.installationCost, language))}
            </View>
            <View style={[styles.divider, { backgroundColor: theme.divider }]} />
            <View style={{ gap: 8 }}>
              {summaryRow(t('calc.productionCost'), formatMoney(result.productionCost, language), true)}
              {summaryRow(t('calc.sellingPrice'), formatMoney(result.sellingPrice, language), true)}
              {summaryRow(t('calc.profit'), formatMoney(result.estimatedProfit, language), true)}
            </View>
          </>
        ) : (
          <View style={{ gap: 7 }}>
            {(result.errors.length > 0 ? result.errors : ['invalid_dimensions']).map((code) => (
              <View key={code} style={styles.errorRow}>
                <Text style={{ color: theme.danger }}>•</Text>
                <Text style={[styles.errorText, { color: theme.danger }]}>{t(errorKey(code))}</Text>
              </View>
            ))}
          </View>
        )}

        <InlineNotice icon="information-circle-outline" text={t('calc.estimateDisclaimer')} />

        <View style={styles.actions}>
          <GlassButton label={t('calc.save')} icon="bookmark-outline" onPress={openSave} style={{ flexGrow: 1 }} />
          <GlassButton label={t('calc.pdf')} icon="document-text-outline" variant="glass" onPress={exportPdf} loading={busyAction === 'pdf'} disabled={Boolean(busyAction)} style={{ flexGrow: 1 }} />
          <GlassButton label={t('calc.share')} icon="share-outline" variant="glass" onPress={shareCurrent} loading={busyAction === 'share'} disabled={Boolean(busyAction)} style={{ flexGrow: 1 }} />
          {isStaff ? <GlassButton label={t('calc.convert')} icon="receipt-outline" variant="glass" onPress={openConvert} style={{ flexGrow: 1 }} /> : null}
          {editingId ? <GlassButton label={t('calc.new')} icon="add-circle-outline" variant="ghost" onPress={resetForm} style={{ flexGrow: 1 }} /> : null}
        </View>
      </GlassSurface>

      {/* Saved estimates */}
      <View style={{ marginTop: spacing.xxxl, gap: spacing.lg }}>
        <SectionHeader title={t('calc.savedList')} actionLabel={t('calc.new')} onAction={resetForm} />
        {data.calculations.length === 0 ? (
          <GlassSurface contentStyle={styles.emptySaved}>
            <Text style={[styles.emptySavedText, { color: theme.textSecondary }]}>{t('calc.empty')}</Text>
          </GlassSurface>
        ) : (
          data.calculations.map((record) => {
            const isEditing = record.id === editingId;
            return (
              <GlassSurface key={record.id} contentStyle={styles.savedCard}>
                <PressableScale onPress={() => loadRecord(record)} style={{ flex: 1, gap: 3 }} accessibilityLabel={record.name}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={[styles.savedName, { color: theme.text }]}>{record.name}</Text>
                    {isEditing ? <Badge label={t('calc.edit')} tone="primary" /> : null}
                  </View>
                  <Text style={[styles.savedMeta, { color: theme.textSecondary }]}>
                    {formatMoney(record.result.sellingPrice, language)} · {formatDate(record.updatedAt, language)}
                  </Text>
                </PressableScale>
                <GlassIconButton
                  icon="copy-outline"
                  onPress={() => duplicateRecord(record)}
                  accessibilityLabel={`${t('calc.duplicate')}: ${record.name}`}
                  size={38}
                  iconSize={18}
                  disabled={busyAction === `dup-${record.id}`}
                />
                <GlassIconButton icon="trash-outline" onPress={() => setDeleteTarget(record)} accessibilityLabel={`${t('common.delete')}: ${record.name}`} size={38} iconSize={18} tint={theme.danger} />
              </GlassSurface>
            );
          })
        )}
      </View>

      {/* Save name dialog */}
      <DialogShell visible={nameModal} title={t('calc.save')} onClose={() => !saving && setNameModal(false)}>
        <TextField
          label={t('calc.name')}
          value={nameDraft}
          onChangeText={(value) => {
            setNameDraft(value);
            if (nameError) setNameError(null);
          }}
          placeholder={t('calc.namePlaceholder')}
          error={nameError ?? undefined}
          required
          autoFocus
        />
        <View style={styles.dialogActions}>
          <GlassButton label={t('common.cancel')} variant="glass" onPress={() => setNameModal(false)} disabled={saving} style={{ flex: 1 }} />
          <GlassButton label={t('common.save')} onPress={saveRecord} loading={saving} disabled={saving} style={{ flex: 1 }} />
        </View>
      </DialogShell>

      {/* Convert to order dialog */}
      <DialogShell visible={convertModal} title={t('calc.convertTitle')} onClose={() => !converting && setConvertModal(false)}>
        <Text style={[styles.dialogText, { color: theme.textSecondary }]}>{t('calc.convertConfirm', { name: customerName.trim() || '—' })}</Text>
        <TextField label={t('order.customer')} value={customerName} onChangeText={setCustomerName} placeholder={t('auth.namePlaceholder')} required />
        <TextField label={t('order.phone')} value={customerPhone} onChangeText={setCustomerPhone} placeholder={t('auth.phonePlaceholder')} keyboardType="phone-pad" required />
        <TextField label={t('order.address')} value={customerAddress} onChangeText={setCustomerAddress} placeholder={t('auth.addressPlaceholder')} optionalLabel={t('common.optional')} />
        <View style={[styles.convertSummary, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
          <Text style={[styles.convertSummaryLabel, { color: theme.textSecondary }]}>{t('calc.sellingPrice')}</Text>
          <Text style={[styles.convertSummaryValue, { color: theme.text }]}>{formatMoney(result.sellingPrice, language)}</Text>
        </View>
        {convertError ? <InlineNotice icon="alert-circle-outline" text={convertError} tone="error" /> : null}
        <View style={styles.dialogActions}>
          <GlassButton label={t('common.cancel')} variant="glass" onPress={() => setConvertModal(false)} disabled={converting} style={{ flex: 1 }} />
          <GlassButton label={t('calc.convert')} icon="receipt-outline" onPress={convertToOrder} loading={converting} disabled={converting} style={{ flex: 1 }} />
        </View>
      </DialogShell>

      <ConfirmModal
        visible={Boolean(deleteTarget)}
        title={t('common.delete')}
        message={deleteTarget ? t('calc.deleteConfirm', { name: deleteTarget.name }) : undefined}
        confirmLabel={t('common.delete')}
        destructive
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.md,
  },
  cardContent: {
    padding: 18,
    gap: 13,
  },
  cardTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    letterSpacing: -0.35,
  },
  fieldLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    lineHeight: 17,
  },
  row3: {
    flexDirection: 'row',
    gap: 8,
  },
  numInput: {
    textAlign: 'center',
    paddingHorizontal: 6,
    fontFamily: fonts.semibold,
  },
  resultCard: {
    marginTop: spacing.xl,
  },
  resultContent: {
    padding: 20,
    gap: 12,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  resultKicker: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1.2,
  },
  priceBig: {
    fontFamily: fonts.bold,
    fontSize: 32,
    lineHeight: 39,
    letterSpacing: -0.9,
    marginTop: 3,
  },
  priceUnavailable: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 22,
    marginTop: 6,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  resultLabel: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  resultValue: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
    textAlign: 'right',
  },
  sheetNote: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: -3,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 3,
  },
  groupLabel: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1.0,
    textTransform: 'uppercase',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  errorText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emptySaved: {
    padding: 20,
    alignItems: 'center',
  },
  emptySavedText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    textAlign: 'center',
  },
  savedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 10,
  },
  savedName: {
    fontFamily: fonts.semibold,
    fontSize: 14.5,
    flexShrink: 1,
  },
  savedMeta: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.xs,
  },
  dialogText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  convertSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
  },
  convertSummaryLabel: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
  },
  convertSummaryValue: {
    fontFamily: fonts.bold,
    fontSize: 17,
  },
});
