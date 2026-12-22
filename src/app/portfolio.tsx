import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useGridMetrics } from '@/components/domain/Catalog';
import { PortfolioCard } from '@/components/domain/Orders';
import { Chip, GlassButton, GlassSurface } from '@/components/ui/Glass';
import { EmptyState, PageHeader, Screen } from '@/components/ui/Layout';
import { PhotoPager } from '@/components/ui/Media';
import { DialogShell } from '@/components/ui/Modal';
import { useApp } from '@/context/AppContext';
import { fonts, radius, spacing } from '@/theme';
import { formatDate, formatMoney } from '@/utils/format';
import { localize } from '@/utils/text';

export default function PortfolioScreen() {
  const { theme, t, language, data } = useApp();
  const { cardWidth, gap } = useGridMetrics();
  const [categoryId, setCategoryId] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const published = useMemo(() => data.portfolio.filter((project) => project.isPublished), [data.portfolio]);
  const categories = useMemo(() => data.categories.filter((category) => published.some((project) => project.categoryId === category.id)), [data.categories, published]);
  const filtered = useMemo(() => (categoryId === 'all' ? published : published.filter((project) => project.categoryId === categoryId)), [published, categoryId]);
  const selected = selectedId ? published.find((project) => project.id === selectedId) ?? null : null;

  const categoryName = (id: string) => {
    const category = data.categories.find((item) => item.id === id);
    return category ? localize(category.name, language) : undefined;
  };
  const selectedCategory = selected ? categories.find((category) => category.id === selected.categoryId) : undefined;
  const selectedMaster = selected?.masterId ? data.masters.find((master) => master.id === selected.masterId) : undefined;

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={40}>
      <PageHeader title={t('portfolio.title')} />
      <Text style={[styles.lead, { color: theme.textSecondary }]}>{t('portfolio.subtitle')}</Text>

      {published.length === 0 ? (
        <EmptyState icon="images-outline" title={t('portfolio.empty')} />
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.filterStrip}>
            <Chip label={t('portfolio.all')} selected={categoryId === 'all'} onPress={() => setCategoryId('all')} />
            {categories.map((category) => (
              <Chip key={category.id} label={localize(category.name, language)} selected={categoryId === category.id} onPress={() => setCategoryId(category.id)} />
            ))}
          </ScrollView>

          <View style={[styles.grid, { gap, marginTop: spacing.lg }]}>
            {filtered.map((project) => (
              <PortfolioCard
                key={project.id}
                project={project}
                width={cardWidth}
                categoryName={categoryName(project.categoryId)}
                onPress={() => setSelectedId(project.id)}
              />
            ))}
          </View>
        </>
      )}

      <DialogShell visible={Boolean(selected)} title={selected ? localize(selected.title, language) : ''} onClose={() => setSelectedId(null)}>
        {selected ? (
          <>
            <PhotoPager images={selected.images} aspectRatio={0.74} rounded />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {categoryName(selected.categoryId) ? <Chip label={categoryName(selected.categoryId) ?? ''} /> : null}
              <Chip label={`${t('portfolio.completed')}: ${formatDate(selected.completedAt, language)}`} />
            </View>
            {localize(selected.description, language) ? (
              <Text style={[styles.description, { color: theme.textSecondary }]}>{localize(selected.description, language)}</Text>
            ) : null}

            <GlassSurface radius={radius.md} contentStyle={styles.infoBox}>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{t('portfolio.approxPrice')}</Text>
                <Text style={[styles.infoValue, { color: theme.primary }]}>{formatMoney(selected.approximatePrice, language)}</Text>
              </View>
              {selected.widthCm > 0 || selected.heightCm > 0 || selected.depthCm > 0 ? (
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{t('portfolio.dimensions')}</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>
                    {selected.widthCm} × {selected.heightCm} × {selected.depthCm} {t('unit.cm')}
                  </Text>
                </View>
              ) : null}
              {selectedMaster ? (
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{t('portfolio.master')}</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{selectedMaster.name}</Text>
                </View>
              ) : null}
              {selected.materials.length > 0 ? (
                <View style={{ gap: 4 }}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{t('portfolio.materials')}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {selected.materials.map((material, index) => (
                      <Chip key={`${material.ru}-${index}`} label={localize(material, language)} />
                    ))}
                  </View>
                </View>
              ) : null}
            </GlassSurface>

            <GlassButton
              label={t('home.builderCta')}
              icon="construct-outline"
              onPress={() => {
                const slug = selectedCategory?.slug;
                setSelectedId(null);
                router.push(slug ? { pathname: '/builder', params: { category: slug } } : '/builder');
              }}
              fullWidth
            />
          </>
        ) : null}
      </DialogShell>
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
  bleed: {
    marginHorizontal: -20,
    marginTop: spacing.xs,
  },
  filterStrip: {
    paddingHorizontal: 20,
    gap: 8,
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: 14.5,
    lineHeight: 22,
  },
  infoBox: {
    padding: 14,
    gap: 11,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  infoLabel: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 12.5,
    lineHeight: 18,
  },
  infoValue: {
    flex: 1.2,
    fontFamily: fonts.semibold,
    fontSize: 13.5,
    lineHeight: 18,
    textAlign: 'right',
  },
});
