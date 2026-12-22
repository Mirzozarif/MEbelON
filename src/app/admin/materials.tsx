import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AdminGuard } from '@/components/domain/AdminGuard';
import { ColorSwatch, LocalizedField, SegmentedControl, SelectField, TextField, ToggleRow, type SelectOption } from '@/components/ui/Form';
import { Badge, GlassButton, GlassIconButton, GlassSurface } from '@/components/ui/Glass';
import { EmptyState, InlineNotice, PageHeader, Screen } from '@/components/ui/Layout';
import { ConfirmModal, DialogShell } from '@/components/ui/Modal';
import { useApp } from '@/context/AppContext';
import { RepoError } from '@/data/repository';
import type { TranslationKey } from '@/i18n';
import { fonts, spacing } from '@/theme';
import type { AccessoryOption, AccessoryUnit, CalculatorConfig, LocalizedText, Material, MaterialKind } from '@/types';
import { newId } from '@/utils/id';
import { localize } from '@/utils/text';

type Tab = 'materials' | 'norms' | 'extras';

const emptyText = (): LocalizedText => ({ ru: '', tj: '', en: '' });
const UNITS: AccessoryUnit[] = ['fixed', 'per_door', 'per_drawer', 'per_m2'];
const unitKey = (unit: AccessoryUnit): TranslationKey => `unit.${unit}` as TranslationKey;

const num = (value: string): number => {
  const parsed = Number(value.replace(',', '.').trim());
  return Number.isFinite(parsed) ? parsed : NaN;
};

interface AccDraft {
  id: string;
  name: LocalizedText;
  price: string;
  unit: AccessoryUnit;
}

export default function AdminMaterialsScreen() {
  const { theme, t, language, data, repo, refresh, notify } = useApp();
  const [tab, setTab] = useState<Tab>('materials');

  // ------------------------------------------------------------ Materials CRUD
  const materials = useMemo(() => [...data.materials].sort((a, b) => a.sortOrder - b.sortOrder), [data.materials]);
  const [materialOpen, setMaterialOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [mName, setMName] = useState<LocalizedText>(emptyText());
  const [mKind, setMKind] = useState<MaterialKind>('board');
  const [mPrice, setMPrice] = useState('');
  const [mSheetW, setMSheetW] = useState('2800');
  const [mSheetH, setMSheetH] = useState('2070');
  const [mThickness, setMThickness] = useState('16');
  const [mColor, setMColor] = useState('#C8A27A');
  const [mSort, setMSort] = useState('0');
  const [mActive, setMActive] = useState(true);
  const [materialError, setMaterialError] = useState<string | null>(null);
  const [savingMaterial, setSavingMaterial] = useState(false);
  const [deleteMaterialTarget, setDeleteMaterialTarget] = useState<Material | null>(null);
  const [deletingMaterial, setDeletingMaterial] = useState(false);

  const kindOptions: SelectOption[] = [
    { value: 'board', label: t('materials.kindBoard') },
    { value: 'edge', label: t('materials.kindEdge') },
  ];

  const openNewMaterial = () => {
    setEditingMaterial(null);
    setMName(emptyText());
    setMKind('board');
    setMPrice('');
    setMSheetW('2800');
    setMSheetH('2070');
    setMThickness('16');
    setMColor('#C8A27A');
    setMSort(String(materials.length > 0 ? Math.max(...materials.map((item) => item.sortOrder)) + 1 : 1));
    setMActive(true);
    setMaterialError(null);
    setMaterialOpen(true);
  };

  const openEditMaterial = (material: Material) => {
    setEditingMaterial(material);
    setMName(material.name);
    setMKind(material.kind);
    setMPrice(String(material.pricePerUnit));
    setMSheetW(String(material.sheetWidthMm));
    setMSheetH(String(material.sheetHeightMm));
    setMThickness(String(material.thicknessMm));
    setMColor(material.colorHex);
    setMSort(String(material.sortOrder));
    setMActive(material.isActive);
    setMaterialError(null);
    setMaterialOpen(true);
  };

  const saveMaterial = async () => {
    if (!repo) return;
    setMaterialError(null);
    if (!mName.ru.trim()) {
      setMaterialError(t('common.requiredFields'));
      return;
    }
    const price = num(mPrice);
    const sort = num(mSort);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(sort) || sort < 0) {
      setMaterialError(t('form.invalidNumber'));
      return;
    }
    const isBoard = mKind === 'board';
    const sheetW = isBoard ? num(mSheetW) : 0;
    const sheetH = isBoard ? num(mSheetH) : 0;
    const thickness = isBoard ? num(mThickness) : 0;
    if (isBoard && (!Number.isFinite(sheetW) || sheetW <= 0 || !Number.isFinite(sheetH) || sheetH <= 0 || !Number.isFinite(thickness) || thickness < 8 || thickness > 40)) {
      setMaterialError(t('form.invalidNumber'));
      return;
    }
    const color = mColor.trim() || '#CCCCCC';
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
      setMaterialError(t('form.invalidHex'));
      return;
    }
    const material: Material = {
      id: editingMaterial?.id ?? newId(),
      name: mName,
      kind: mKind,
      pricePerUnit: Math.round(price * 100) / 100,
      sheetWidthMm: sheetW,
      sheetHeightMm: sheetH,
      thicknessMm: thickness,
      colorHex: color,
      isActive: mActive,
      sortOrder: Math.round(sort),
    };
    setSavingMaterial(true);
    try {
      await repo.saveMaterial(material);
      await refresh();
      notify(t('materials.saved'));
      setMaterialOpen(false);
    } catch (caught) {
      if (caught instanceof RepoError && caught.code === 'not_authorized') setMaterialError(t('admin.notAuthorized'));
      else setMaterialError(t('common.errorGeneric'));
    } finally {
      setSavingMaterial(false);
    }
  };

  const confirmDeleteMaterial = async () => {
    if (!deleteMaterialTarget || !repo) return;
    setDeletingMaterial(true);
    try {
      await repo.deleteMaterial(deleteMaterialTarget.id);
      await refresh();
      notify(t('common.deleted'));
      setDeleteMaterialTarget(null);
    } catch (caught) {
      if (caught instanceof RepoError && caught.code === 'material_in_use') notify(t('materials.inUse'), 'error');
      else if (caught instanceof RepoError && caught.code === 'not_authorized') notify(t('admin.notAuthorized'), 'error');
      else notify(t('common.errorGeneric'), 'error');
    } finally {
      setDeletingMaterial(false);
    }
  };

  // ------------------------------------------------------------ Calculator config
  const config = data.calculatorConfig;
  const [waste, setWaste] = useState(String(config.sheetWastePercent));
  const [edgeWaste, setEdgeWaste] = useState(String(config.edgeWastePercent));
  const [labor, setLabor] = useState(String(config.laborRatePerM2));
  const [edgeLabor, setEdgeLabor] = useState(String(config.edgeBandingRatePerM));
  const [installM2, setInstallM2] = useState(String(config.installationRatePerM2));
  const [installFixed, setInstallFixed] = useState(String(config.installationFixed));
  const [overhead, setOverhead] = useState(String(config.manufacturingOverheadPercent));
  const [margin, setMargin] = useState(String(config.targetMarginPercent));
  const [tierRates, setTierRates] = useState<Record<string, { perDoor: string; perDrawer: string; perShelf: string }>>(() =>
    Object.fromEntries(
      config.hardwareTiers.map((tier) => [tier.id, { perDoor: String(tier.perDoor), perDrawer: String(tier.perDrawer), perShelf: String(tier.perShelf) }]),
    ),
  );
  const [accDrafts, setAccDrafts] = useState<AccDraft[]>(() =>
    config.accessories.map((item) => ({ id: item.id, name: item.name, price: String(item.price), unit: item.unit })),
  );
  const [configError, setConfigError] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);

  const setTierRate = (tierId: string, field: 'perDoor' | 'perDrawer' | 'perShelf', value: string) => {
    setTierRates((previous) => ({
      ...previous,
      [tierId]: { perDoor: previous[tierId]?.perDoor ?? '0', perDrawer: previous[tierId]?.perDrawer ?? '0', perShelf: previous[tierId]?.perShelf ?? '0', [field]: value },
    }));
  };

  const updateAccName = (index: number, value: string) => {
    setAccDrafts((previous) => previous.map((item, i) => (i === index ? { ...item, name: { ...item.name, [language]: value } } : item)));
  };
  const updateAccPrice = (index: number, value: string) => {
    setAccDrafts((previous) => previous.map((item, i) => (i === index ? { ...item, price: value } : item)));
  };
  const updateAccUnit = (index: number, value: AccessoryUnit) => {
    setAccDrafts((previous) => previous.map((item, i) => (i === index ? { ...item, unit: value } : item)));
  };

  const saveConfig = async () => {
    if (!repo) return;
    setConfigError(null);
    const numbers = {
      sheetWastePercent: num(waste),
      edgeWastePercent: num(edgeWaste),
      laborRatePerM2: num(labor),
      edgeBandingRatePerM: num(edgeLabor),
      installationRatePerM2: num(installM2),
      installationFixed: num(installFixed),
      manufacturingOverheadPercent: num(overhead),
      targetMarginPercent: num(margin),
    };
    if (
      Object.values(numbers).some((value) => !Number.isFinite(value) || value < 0) ||
      numbers.sheetWastePercent > 100 ||
      numbers.edgeWastePercent > 300 ||
      numbers.manufacturingOverheadPercent > 500 ||
      numbers.targetMarginPercent > 95 ||
      [numbers.laborRatePerM2, numbers.edgeBandingRatePerM, numbers.installationRatePerM2, numbers.installationFixed].some((value) => value > 1e9)
    ) {
      setConfigError(t('config.invalid'));
      return;
    }
    const tiers = [];
    for (const tier of config.hardwareTiers) {
      const rates = tierRates[tier.id] ?? { perDoor: '0', perDrawer: '0', perShelf: '0' };
      const perDoor = num(rates.perDoor);
      const perDrawer = num(rates.perDrawer);
      const perShelf = num(rates.perShelf);
      if (![perDoor, perDrawer, perShelf].every((value) => Number.isFinite(value) && value >= 0)) {
        setConfigError(t('config.invalid'));
        return;
      }
      tiers.push({ ...tier, perDoor, perDrawer, perShelf });
    }
    const accessories: AccessoryOption[] = [];
    for (const draft of accDrafts) {
      if (!Object.values(draft.name).some((value) => value.trim())) {
        setConfigError(t('config.invalid'));
        return;
      }
      const price = num(draft.price);
      if (!Number.isFinite(price) || price < 0) {
        setConfigError(t('config.invalid'));
        return;
      }
      accessories.push({ id: draft.id, name: draft.name, price: Math.round(price * 100) / 100, unit: draft.unit });
    }
    const next: CalculatorConfig = { currency: 'TJS', ...numbers, hardwareTiers: tiers, accessories };
    setSavingConfig(true);
    try {
      await repo.saveCalculatorConfig(next);
      await refresh();
      notify(t('config.saved'));
    } catch (caught) {
      if (caught instanceof RepoError && caught.code === 'not_authorized') setConfigError(t('admin.notAuthorized'));
      else setConfigError(t('common.errorGeneric'));
    } finally {
      setSavingConfig(false);
    }
  };

  const tabOptions: { value: Tab; label: string }[] = [
    { value: 'materials', label: t('admin.materials') },
    { value: 'norms', label: t('config.title') },
    { value: 'extras', label: t('config.hardware') },
  ];

  const unitOptions: SelectOption[] = UNITS.map((unit) => ({ value: unit, label: t(unitKey(unit)) }));

  return (
    <AdminGuard title={t('admin.materials')} subtitle={t('admin.materialsSub')}>
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={48}>
        <PageHeader
          title={t('admin.materials')}
          subtitle={t('admin.materialsSub')}
          right={tab === 'materials' ? <GlassButton label={t('materials.new')} icon="add-outline" size="sm" onPress={openNewMaterial} /> : undefined}
        />

        <View style={{ marginBottom: spacing.lg }}>
          <SegmentedControl<Tab> options={tabOptions} value={tab} onChange={setTab} />
        </View>

        {tab === 'materials' ? (
          materials.length === 0 ? (
            <EmptyState icon="layers-outline" title={t('form.noMaterials')} actionLabel={t('materials.new')} onAction={openNewMaterial} />
          ) : (
            <View style={{ gap: 10 }}>
              {materials.map((material) => (
                <GlassSurface key={material.id} contentStyle={styles.materialCard}>
                  <ColorSwatch color={material.colorHex} size={30} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
                      {localize(material.name, language)}
                    </Text>
                    <Text style={[styles.meta, { color: theme.textSecondary }]}>
                      {material.kind === 'board' ? t('materials.kindBoard') : t('materials.kindEdge')} · {material.pricePerUnit}{' '}
                      {material.kind === 'board' ? t('materials.unitM2') : t('materials.unitM')}
                    </Text>
                    {material.kind === 'board' ? (
                      <Text style={[styles.meta, { color: theme.textSecondary }]}>
                        {material.sheetWidthMm} × {material.sheetHeightMm} {t('unit.mm')} · {material.thicknessMm} {t('unit.mm')}
                      </Text>
                    ) : null}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                      <Badge label={material.isActive ? t('materials.active') : t('common.no')} tone={material.isActive ? 'success' : 'secondary'} icon={material.isActive ? 'eye-outline' : 'eye-off-outline'} />
                      <Badge label={`${t('materials.sort')}: ${material.sortOrder}`} tone="info" />
                    </View>
                  </View>
                  <View style={{ gap: 6 }}>
                    <GlassIconButton icon="create-outline" size={38} iconSize={18} onPress={() => openEditMaterial(material)} accessibilityLabel={`${t('common.edit')}: ${localize(material.name, language)}`} />
                    <GlassIconButton icon="trash-outline" size={38} iconSize={18} tint={theme.danger} onPress={() => setDeleteMaterialTarget(material)} accessibilityLabel={`${t('common.delete')}: ${localize(material.name, language)}`} />
                  </View>
                </GlassSurface>
              ))}
            </View>
          )
        ) : null}

        {tab === 'norms' ? (
          <>
            <GlassSurface contentStyle={styles.formCard}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('config.title')}</Text>
              <Text style={[styles.hint, { color: theme.textSecondary }]}>{t('config.subtitle')}</Text>
              <TextField label={t('config.waste')} value={waste} onChangeText={setWaste} keyboardType="decimal-pad" />
              <TextField label={t('config.edgeWaste')} value={edgeWaste} onChangeText={setEdgeWaste} keyboardType="decimal-pad" />
              <TextField label={t('config.labor')} value={labor} onChangeText={setLabor} keyboardType="decimal-pad" />
              <TextField label={t('config.edgeLabor')} value={edgeLabor} onChangeText={setEdgeLabor} keyboardType="decimal-pad" />
              <TextField label={t('config.installM2')} value={installM2} onChangeText={setInstallM2} keyboardType="decimal-pad" />
              <TextField label={t('config.installFixed')} value={installFixed} onChangeText={setInstallFixed} keyboardType="decimal-pad" />
              <TextField label={t('config.overhead')} value={overhead} onChangeText={setOverhead} keyboardType="decimal-pad" />
              <TextField label={t('config.margin')} value={margin} onChangeText={setMargin} keyboardType="decimal-pad" />
            </GlassSurface>

            <GlassSurface style={styles.card} contentStyle={styles.formCard}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('config.hardware')}</Text>
              {config.hardwareTiers.length === 0 ? <InlineNotice icon="alert-circle-outline" text={t('config.invalid')} tone="warning" /> : null}
              {config.hardwareTiers.map((tier) => {
                const rates = tierRates[tier.id] ?? { perDoor: '0', perDrawer: '0', perShelf: '0' };
                return (
                  <View key={tier.id} style={{ gap: 8 }}>
                    <Text style={[styles.tierName, { color: theme.primary }]}>{localize(tier.name, language)}</Text>
                    <View style={styles.tripleRow}>
                      <TextField label={t('config.perDoor')} value={rates.perDoor} onChangeText={(value) => setTierRate(tier.id, 'perDoor', value)} keyboardType="decimal-pad" />
                      <TextField label={t('config.perDrawer')} value={rates.perDrawer} onChangeText={(value) => setTierRate(tier.id, 'perDrawer', value)} keyboardType="decimal-pad" />
                      <TextField label={t('config.perShelf')} value={rates.perShelf} onChangeText={(value) => setTierRate(tier.id, 'perShelf', value)} keyboardType="decimal-pad" />
                    </View>
                  </View>
                );
              })}
            </GlassSurface>

            {configError ? <InlineNotice icon="alert-circle-outline" text={configError} tone="error" /> : null}
            <GlassButton label={t('config.save')} icon="checkmark-circle-outline" size="lg" onPress={saveConfig} loading={savingConfig} disabled={savingConfig} fullWidth style={{ marginTop: spacing.md }} />
          </>
        ) : null}

        {tab === 'extras' ? (
          <>
            <GlassSurface contentStyle={styles.formCard}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('config.accessories')}</Text>
              <Text style={[styles.hint, { color: theme.textSecondary }]}>{t('config.accessoriesHint')}</Text>
              {accDrafts.length === 0 ? (
                <Text style={[styles.hint, { color: theme.textSecondary }]}>{t('calc.empty')}</Text>
              ) : (
                accDrafts.map((draft, index) => (
                  <View key={draft.id} style={[styles.accCard, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <Text style={[styles.tierName, { color: theme.primary }]}>#{index + 1}</Text>
                      <GlassIconButton icon="trash-outline" size={34} iconSize={17} tint={theme.danger} onPress={() => setAccDrafts((previous) => previous.filter((_, i) => i !== index))} accessibilityLabel={t('common.remove')} />
                    </View>
                    <TextField label={t('config.accessoryName')} value={draft.name[language] ?? ''} onChangeText={(value) => updateAccName(index, value)} placeholder={localize(draft.name, language)} />
                    <View style={styles.tripleRow}>
                      <TextField label={t('materials.price')} value={draft.price} onChangeText={(value) => updateAccPrice(index, value)} keyboardType="decimal-pad" placeholder="0" />
                      <SelectField label={t('materials.kind')} value={draft.unit} options={unitOptions} onChange={(value) => updateAccUnit(index, value as AccessoryUnit)} containerStyle={{ flex: 1.4 }} />
                    </View>
                  </View>
                ))
              )}
              <GlassButton
                label={t('common.add')}
                icon="add-circle-outline"
                variant="glass"
                size="sm"
                onPress={() => setAccDrafts((previous) => [...previous, { id: newId(), name: emptyText(), price: '0', unit: 'fixed' }])}
              />
            </GlassSurface>

            {configError ? <InlineNotice icon="alert-circle-outline" text={configError} tone="error" /> : null}
            <GlassButton label={t('config.save')} icon="checkmark-circle-outline" size="lg" onPress={saveConfig} loading={savingConfig} disabled={savingConfig} fullWidth style={{ marginTop: spacing.md }} />
          </>
        ) : null}

        {/* Material editor */}
        <DialogShell visible={materialOpen} title={editingMaterial ? t('materials.edit') : t('materials.new')} onClose={() => !savingMaterial && setMaterialOpen(false)}>
          <LocalizedField label={t('materials.name')} value={mName} onChange={setMName} required />
          <SelectField label={t('materials.kind')} value={mKind} options={kindOptions} onChange={(value) => setMKind(value as MaterialKind)} />
          <TextField
            label={`${t('materials.price')}, ${mKind === 'board' ? t('materials.unitM2') : t('materials.unitM')}`}
            value={mPrice}
            onChangeText={setMPrice}
            keyboardType="decimal-pad"
            placeholder="0"
            required
          />
          {mKind === 'board' ? (
            <>
              <Text style={[styles.fieldHint, { color: theme.textSecondary }]}>{t('materials.sheet')}</Text>
              <View style={styles.tripleRow}>
                <TextField label={t('builder.width')} value={mSheetW} onChangeText={setMSheetW} keyboardType="number-pad" />
                <TextField label={t('builder.height')} value={mSheetH} onChangeText={setMSheetH} keyboardType="number-pad" />
                <TextField label={t('materials.thickness')} value={mThickness} onChangeText={setMThickness} keyboardType="decimal-pad" />
              </View>
              <Text style={[styles.hint, { color: theme.textTertiary }]}>{t('materials.sheetHint')}</Text>
            </>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
            <ColorSwatch color={/^#[0-9a-fA-F]{6}$/.test(mColor) ? mColor : '#CCCCCC'} size={36} />
            <TextField label={t('materials.color')} value={mColor} onChangeText={setMColor} autoCapitalize="characters" containerStyle={{ flex: 1 }} />
          </View>
          <TextField label={t('materials.sort')} value={mSort} onChangeText={setMSort} keyboardType="number-pad" />
          <ToggleRow label={t('materials.active')} value={mActive} onValueChange={setMActive} />
          {materialError ? <InlineNotice icon="alert-circle-outline" text={materialError} tone="error" /> : null}
          <View style={styles.dialogActions}>
            <GlassButton label={t('common.cancel')} variant="glass" onPress={() => setMaterialOpen(false)} disabled={savingMaterial} style={{ flex: 1 }} />
            <GlassButton label={t('common.save')} onPress={saveMaterial} loading={savingMaterial} disabled={savingMaterial} style={{ flex: 1 }} />
          </View>
        </DialogShell>

        <ConfirmModal
          visible={Boolean(deleteMaterialTarget)}
          title={t('common.delete')}
          message={deleteMaterialTarget ? t('materials.deleteConfirm', { name: localize(deleteMaterialTarget.name, language) }) : undefined}
          confirmLabel={t('common.delete')}
          destructive
          busy={deletingMaterial}
          onCancel={() => setDeleteMaterialTarget(null)}
          onConfirm={confirmDeleteMaterial}
        />
      </Screen>
    </AdminGuard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.md,
  },
  materialCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  name: {
    fontFamily: fonts.semibold,
    fontSize: 14.5,
    lineHeight: 19,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  formCard: {
    padding: 18,
    gap: 13,
  },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    letterSpacing: -0.35,
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  fieldHint: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    marginBottom: -6,
  },
  tierName: {
    fontFamily: fonts.bold,
    fontSize: 14,
  },
  tripleRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
  accCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.xs,
  },
});
