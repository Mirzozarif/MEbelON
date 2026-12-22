import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Chip, GlassButton, GlassSurface, PressableScale, type IconName } from '@/components/ui/Glass';
import { SelectField, Stepper, TextField, type SelectOption } from '@/components/ui/Form';
import { InlineNotice, PageHeader, Screen } from '@/components/ui/Layout';
import { Photo } from '@/components/ui/Media';
import { useApp } from '@/context/AppContext';
import { RepoError } from '@/data/repository';
import { useBuilder } from '@/features/builder/useBuilder';
import { errorKey } from '@/i18n';
import { fonts, spacing } from '@/theme';
import { formatMoney, formatNumber } from '@/utils/format';
import { localize } from '@/utils/text';

export default function BuilderScreen() {
  const { theme, t, language, data, user, mode, notify } = useApp();
  const params = useLocalSearchParams<{ category?: string; productId?: string; width?: string; height?: string; depth?: string }>();
  const readParam = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const builder = useBuilder({
    categorySlug: readParam(params.category),
    productId: readParam(params.productId),
    width: readParam(params.width),
    height: readParam(params.height),
    depth: readParam(params.depth),
  });

  const categoryOptions: SelectOption[] = builder.activeCategories.map((category) => ({
    value: category.id,
    label: localize(category.name, language),
    icon: category.icon as IconName,
  }));
  const materialOptions: SelectOption[] = builder.boardMaterials.map((material) => ({
    value: material.id,
    label: localize(material.name, language),
    subtitle: `${formatMoney(material.pricePerUnit, language)} / ${t('unit.m2')} · ${material.thicknessMm} ${t('unit.mm')}`,
    color: material.colorHex,
  }));
  const tierOptions: SelectOption[] = builder.tiers.map((tier) => ({
    value: tier.id,
    label: localize(tier.name, language),
    subtitle: `${t('config.perDoor')} ${formatMoney(tier.perDoor, language)} · ${t('config.perDrawer')} ${formatMoney(tier.perDrawer, language)}`,
  }));
  const colorOptions: SelectOption[] = builder.colors.map((color) => ({
    value: color.hex,
    label: localize(color.name, language),
    color: color.hex,
  }));

  const onSubmit = async () => {
    if (!user) {
      router.push({ pathname: '/sign-in', params: { next: '/builder' } });
      return;
    }
    try {
      const order = await builder.submit(user);
      notify(t('builder.successTitle'));
      router.replace({ pathname: '/order/[id]', params: { id: order.id, created: '1' } });
    } catch (error) {
      if (error instanceof RepoError) {
        const key = errorKey(error.code);
        notify(key === 'common.errorGeneric' ? t('common.errorGeneric') : t(key), 'error');
      } else {
        notify(t('common.errorGeneric'), 'error');
      }
    }
  };

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={44}>
      <PageHeader title={t('builder.title')} />
      <Text style={[styles.lead, { color: theme.textSecondary }]}>{t('builder.subtitle')}</Text>
      {builder.linkedProduct ? (
        <InlineNotice icon="cube-outline" text={t('builder.productBasedOn', { name: localize(builder.linkedProduct.name, language) })} />
      ) : null}
      {!user ? <InlineNotice icon="person-circle-outline" text={t('auth.needAccountText')} tone="warning" /> : null}
      {mode === 'demo' ? <InlineNotice icon="flask-outline" text={t('common.demoModeText')} /> : null}

      {/* 1. Type & dimensions */}
      <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
        <View style={styles.stepHeader}>
          <View style={[styles.stepIndex, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.stepIndexText, { color: theme.primary }]}>1</Text>
          </View>
          <Text style={[styles.cardTitle, { color: theme.text }]}>{t('builder.category')}</Text>
        </View>
        <SelectField value={builder.categoryId} options={categoryOptions} onChange={builder.selectCategory} placeholder={t('builder.category')} />
        <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>{t('builder.dimensions')}</Text>
        <View style={styles.row3}>
          <TextField label={t('builder.width')} value={builder.widthCm} onChangeText={builder.setWidthCm} keyboardType="decimal-pad" inputStyle={styles.numInput} />
          <TextField label={t('builder.height')} value={builder.heightCm} onChangeText={builder.setHeightCm} keyboardType="decimal-pad" inputStyle={styles.numInput} />
          <TextField label={t('builder.depth')} value={builder.depthCm} onChangeText={builder.setDepthCm} keyboardType="decimal-pad" inputStyle={styles.numInput} />
        </View>
      </GlassSurface>

      {/* 2. Materials, color, hardware */}
      <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
        <View style={styles.stepHeader}>
          <View style={[styles.stepIndex, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.stepIndexText, { color: theme.primary }]}>2</Text>
          </View>
          <Text style={[styles.cardTitle, { color: theme.text }]}>{t('calc.materials')}</Text>
        </View>
        {builder.boardMaterials.length === 0 ? (
          <InlineNotice icon="alert-circle-outline" text={t('form.noMaterials')} tone="warning" />
        ) : (
          <SelectField label={t('builder.material')} value={builder.materialId} options={materialOptions} onChange={builder.setMaterialId} />
        )}
        {colorOptions.length > 0 ? (
          <SelectField label={t('builder.color')} value={builder.colorHex} options={colorOptions} onChange={builder.setColorHex} />
        ) : (
          <TextField label={t('builder.color')} value={builder.colorText} onChangeText={builder.setColorText} placeholder={t('builder.colorPlaceholder')} optionalLabel={t('common.optional')} />
        )}
        <SelectField label={t('builder.hardware')} value={builder.hardwareTierId} options={tierOptions} onChange={builder.setHardwareTierId} />
      </GlassSurface>

      {/* 3. Layout */}
      <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
        <View style={styles.stepHeader}>
          <View style={[styles.stepIndex, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.stepIndexText, { color: theme.primary }]}>3</Text>
          </View>
          <Text style={[styles.cardTitle, { color: theme.text }]}>{t('builder.counts')}</Text>
        </View>
        <Stepper label={t('builder.shelves')} value={builder.shelves} onChange={builder.setShelves} min={0} max={20} />
        <Stepper label={t('builder.doors')} value={builder.doors} onChange={builder.setDoors} min={0} max={12} />
        <Stepper label={t('builder.drawers')} value={builder.drawers} onChange={builder.setDrawers} min={0} max={16} />
      </GlassSurface>

      {/* 4. Accessories */}
      {builder.accessories.length > 0 ? (
        <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
          <View style={styles.stepHeader}>
            <View style={[styles.stepIndex, { backgroundColor: theme.primarySoft }]}>
              <Text style={[styles.stepIndexText, { color: theme.primary }]}>4</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>{t('builder.accessories')}</Text>
              <Text style={[styles.hint, { color: theme.textSecondary }]}>{t('calc.accessoriesHint')}</Text>
            </View>
          </View>
          <View style={styles.chips}>
            {builder.accessories.map((accessory) => {
              const selected = builder.selectedAccessories.includes(accessory.id);
              return (
                <Chip
                  key={accessory.id}
                  label={`${localize(accessory.name, language)} · +${formatMoney(accessory.price, language, false)}`}
                  selected={selected}
                  onPress={() => builder.toggleAccessory(accessory.id)}
                  icon={selected ? 'checkmark-circle' : 'add-circle-outline'}
                />
              );
            })}
          </View>
        </GlassSurface>
      ) : null}

      {/* 5. Requirements, comment, photos */}
      <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
        <View style={styles.stepHeader}>
          <View style={[styles.stepIndex, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.stepIndexText, { color: theme.primary }]}>5</Text>
          </View>
          <Text style={[styles.cardTitle, { color: theme.text }]}>{t('builder.requirements')}</Text>
        </View>
        <TextField
          label={t('builder.requirements')}
          value={builder.requirements}
          onChangeText={builder.setRequirements}
          placeholder={t('builder.requirementsPlaceholder')}
          multiline
          optionalLabel={t('common.optional')}
          maxLength={600}
        />
        <TextField
          label={t('builder.comment')}
          value={builder.comment}
          onChangeText={builder.setComment}
          placeholder={t('builder.commentPlaceholder')}
          multiline
          optionalLabel={t('common.optional')}
          maxLength={600}
        />

        <View style={{ gap: 8 }}>
          <View style={styles.photoHeader}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>{t('builder.photos')}</Text>
            <Text style={[styles.hint, { color: theme.textTertiary }]}>{builder.photos.length}/3</Text>
          </View>
          <Text style={[styles.hint, { color: theme.textSecondary }]}>{t('builder.photoHint')}</Text>
          <View style={styles.photoRow}>
            {builder.photos.map((photo, index) => (
              <View key={`${photo.path}-${index}`} style={styles.photoItem}>
                <Photo uri={photo.url} style={styles.photoThumb} />
                <PressableScale
                  onPress={() => builder.removePhoto(index)}
                  accessibilityLabel={t('common.remove')}
                  style={[styles.photoRemove, { backgroundColor: theme.danger }]}
                >
                  <Ionicons name="close" size={14} color="#FFFFFF" />
                </PressableScale>
              </View>
            ))}
            {builder.photos.length < 3 ? (
              <PressableScale
                onPress={() => (user ? builder.pickPhoto() : router.push({ pathname: '/sign-in', params: { next: '/builder' } }))}
                disabled={builder.uploading}
                accessibilityLabel={t('common.addPhoto')}
                style={[styles.photoAdd, { borderColor: theme.borderStrong, backgroundColor: theme.input }]}
              >
                <Ionicons name={builder.uploading ? 'hourglass-outline' : 'camera-outline'} size={23} color={theme.primary} />
                <Text style={[styles.photoAddText, { color: theme.textSecondary }]} numberOfLines={2}>
                  {builder.uploading ? t('common.uploading') : t('common.addPhoto')}
                </Text>
              </PressableScale>
            ) : null}
          </View>
        </View>
      </GlassSurface>

      {/* Estimate */}
      <GlassSurface style={styles.estimateCard} elevated contentStyle={styles.estimateContent}>
        <View style={styles.estimateHead}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.estimateLabel, { color: theme.textSecondary }]}>{t('builder.estimate')}</Text>
            {builder.estimatedPriceAvailable && builder.estimatedPrice !== null ? (
              <Text style={[styles.estimatePrice, { color: theme.text }]}>{formatMoney(builder.estimatedPrice, language)}</Text>
            ) : (
              <Text style={[styles.estimateUnavailable, { color: theme.danger }]}>{t('calc.unavailable')}</Text>
            )}
          </View>
          <View style={[styles.estimateIcon, { backgroundColor: theme.primarySoft }]}>
            <Ionicons name="sparkles-outline" size={22} color={theme.primary} />
          </View>
        </View>

        {builder.estimatedPriceAvailable && builder.estimate.ok ? (
          <>
            <View style={[styles.breakdown, { borderColor: theme.divider }]}>
              <View style={styles.breakdownRow}>
                <Text style={[styles.breakdownLabel, { color: theme.textSecondary }]}>{t('calc.boardArea')}</Text>
                <Text style={[styles.breakdownValue, { color: theme.text }]}>{formatNumber(builder.estimate.boardAreaM2, language)} {t('unit.m2')}</Text>
              </View>
              <View style={styles.breakdownRow}>
                <Text style={[styles.breakdownLabel, { color: theme.textSecondary }]}>{t('calc.materialCost')}</Text>
                <Text style={[styles.breakdownValue, { color: theme.text }]}>{formatMoney(builder.estimate.materialCost, language)}</Text>
              </View>
              <View style={styles.breakdownRow}>
                <Text style={[styles.breakdownLabel, { color: theme.textSecondary }]}>{t('calc.installationCost')}</Text>
                <Text style={[styles.breakdownValue, { color: theme.text }]}>{formatMoney(builder.estimate.installationCost, language)}</Text>
              </View>
              {builder.selectedAccessories.length > 0 ? (
                <View style={styles.breakdownRow}>
                  <Text style={[styles.breakdownLabel, { color: theme.textSecondary }]}>{t('calc.accessories')}</Text>
                  <Text style={[styles.breakdownValue, { color: theme.text }]}>
                    {formatMoney(Math.max(0, (builder.estimatedPrice ?? 0) - builder.estimate.sellingPrice), language)}
                  </Text>
                </View>
              ) : null}
            </View>
            {data.calculatorConfig.accessories.length > 0 ? <Text style={[styles.hint, { color: theme.textTertiary }]}>{t('calc.accessoriesHint')}</Text> : null}
          </>
        ) : (
          <View style={{ gap: 6 }}>
            {(builder.estimate.errors.length > 0 ? builder.estimate.errors : ['invalid_dimensions']).map((code) => (
              <View key={code} style={styles.errorRow}>
                <Ionicons name="alert-circle-outline" size={16} color={theme.danger} />
                <Text style={[styles.errorText, { color: theme.danger }]}>{t(errorKey(code))}</Text>
              </View>
            ))}
          </View>
        )}

        <InlineNotice icon="information-circle-outline" text={t('builder.estimateNote')} />
        <GlassButton
          label={builder.submitting ? t('builder.submitting') : t('builder.submit')}
          icon="send-outline"
          onPress={onSubmit}
          loading={builder.submitting}
          disabled={builder.submitting || builder.uploading}
          fullWidth
          size="lg"
        />
      </GlassSurface>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: spacing.md,
  },
  card: {
    marginTop: spacing.md,
  },
  cardContent: {
    padding: 18,
    gap: 13,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepIndex: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIndexText: {
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  cardTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    letterSpacing: -0.35,
    flexShrink: 1,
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
  hint: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  photoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  photoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  photoItem: {
    width: 86,
    height: 86,
  },
  photoThumb: {
    width: 86,
    height: 86,
    borderRadius: 18,
  },
  photoRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAdd: {
    width: 86,
    height: 86,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
  },
  photoAddText: {
    fontFamily: fonts.medium,
    fontSize: 10.5,
    lineHeight: 14,
    textAlign: 'center',
  },
  estimateCard: {
    marginTop: spacing.xl,
  },
  estimateContent: {
    padding: 20,
    gap: 13,
  },
  estimateHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  estimateLabel: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  estimatePrice: {
    fontFamily: fonts.bold,
    fontSize: 31,
    lineHeight: 38,
    letterSpacing: -0.9,
    marginTop: 2,
  },
  estimateUnavailable: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 4,
  },
  estimateIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breakdown: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    gap: 8,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  breakdownLabel: {
    fontFamily: fonts.regular,
    fontSize: 13,
    flex: 1,
  },
  breakdownValue: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  errorText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 12.5,
    lineHeight: 18,
  },
});
