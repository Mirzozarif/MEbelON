import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CategoryCard, ProductGrid, discountedPrice, matchesProductQuery } from '@/components/domain/Catalog';
import { Chip, GlassIconButton, PressableScale } from '@/components/ui/Glass';
import { TextField } from '@/components/ui/Form';
import { EmptyState, LargeTitle, Screen } from '@/components/ui/Layout';
import { useApp } from '@/context/AppContext';
import { fonts, spacing } from '@/theme';
import type { Product } from '@/types';
import type { TranslationKey } from '@/i18n';

type SortKey = 'popular' | 'priceAsc' | 'priceDesc' | 'newest';

const SORTS: { value: SortKey; labelKey: TranslationKey }[] = [
  { value: 'popular', labelKey: 'sort.popular' },
  { value: 'priceAsc', labelKey: 'sort.priceAsc' },
  { value: 'priceDesc', labelKey: 'sort.priceDesc' },
  { value: 'newest', labelKey: 'sort.newest' },
];

export default function CatalogScreen() {
  const { theme, t, data, user, refreshing, refresh, toggleFavorite, notify } = useApp();
  const params = useLocalSearchParams<{ category?: string; q?: string }>();
  const categoryParam = Array.isArray(params.category) ? params.category[0] : params.category;
  const qParam = Array.isArray(params.q) ? params.q[0] : params.q;

  // Deep-link params act as the default filter; a user tap or search overrides them until the param changes again.
  const [categoryChoice, setCategoryChoice] = useState<string | null>(null);
  const [queryDraft, setQueryDraft] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>('popular');
  const [lastCategoryParam, setLastCategoryParam] = useState(categoryParam);
  const [lastQueryParam, setLastQueryParam] = useState(qParam);

  if (lastCategoryParam !== categoryParam) {
    setLastCategoryParam(categoryParam);
    setCategoryChoice(null);
  }
  if (lastQueryParam !== qParam) {
    setLastQueryParam(qParam);
    setQueryDraft(null);
  }

  const paramCategoryId = categoryParam ? data.categories.find((category) => category.slug === categoryParam)?.id ?? 'all' : 'all';
  const categoryId = categoryChoice ?? paramCategoryId;
  const query = queryDraft ?? qParam ?? '';
  const setCategoryId = (value: string) => setCategoryChoice(value);
  const setQuery = (value: string) => setQueryDraft(value);

  const categories = useMemo(() => data.categories.filter((category) => category.isActive), [data.categories]);

  const products = useMemo(() => {
    const filtered = data.products.filter((product) => {
      if (!product.isActive) return false;
      if (categoryId !== 'all' && product.categoryId !== categoryId) return false;
      return matchesProductQuery(product, query);
    });
    const sorted = [...filtered];
    switch (sort) {
      case 'priceAsc':
        sorted.sort((a, b) => discountedPrice(a) - discountedPrice(b));
        break;
      case 'priceDesc':
        sorted.sort((a, b) => discountedPrice(b) - discountedPrice(a));
        break;
      case 'newest':
        sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      case 'popular':
      default:
        sorted.sort((a, b) => Number(b.isPopular) - Number(a.isPopular) || Number(b.isFeatured) - Number(a.isFeatured));
        break;
    }
    return sorted;
  }, [data.products, categoryId, query, sort]);

  const openProduct = (product: Product) => router.push({ pathname: '/product/[id]', params: { id: product.id } });

  const requireAuth = (next: string): boolean => {
    if (user) return true;
    router.push({ pathname: '/sign-in', params: { next } });
    return false;
  };

  const onToggleFavorite = async (product: Product) => {
    if (!requireAuth('/catalog')) return;
    try {
      const added = await toggleFavorite(product.id);
      notify(added ? t('common.saved') : t('common.deleted'));
    } catch {
      notify(t('common.errorGeneric'), 'error');
    }
  };

  const resetFilters = () => {
    setCategoryId('all');
    setQuery('');
    setSort('popular');
  };

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.primary} colors={[theme.primary]} />}
      bottomPadding={28}
    >
      <LargeTitle
        title={t('catalog.title')}
        subtitle={t('catalog.subtitle')}
        right={
          <GlassIconButton
            icon="heart-outline"
            onPress={() => router.push(user ? '/favorites' : { pathname: '/sign-in', params: { next: '/favorites' } })}
            accessibilityLabel={t('catalog.favorites')}
          />
        }
      />

      <TextField
        value={query}
        onChangeText={setQuery}
        placeholder={t('catalog.searchPlaceholder')}
        autoCapitalize="none"
        returnKeyType="search"
        inputStyle={{ paddingLeft: 14 }}
      />

      {/* Category strip */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.categoryStrip}>
        <PressableScale
          onPress={() => setCategoryId('all')}
          accessibilityState={{ selected: categoryId === 'all' }}
          style={[
            styles.allTile,
            {
              backgroundColor: categoryId === 'all' ? theme.chipActive : theme.chip,
              borderColor: categoryId === 'all' ? theme.chipActive : theme.glassBorder,
            },
          ]}
        >
          <Text style={{ fontFamily: fonts.semibold, fontSize: 13.5, color: categoryId === 'all' ? theme.onChipActive : theme.text }}>{t('common.all')}</Text>
        </PressableScale>
        {categories.map((category) => (
          <CategoryCard key={category.id} category={category} selected={categoryId === category.id} onPress={() => setCategoryId(category.id)} />
        ))}
      </ScrollView>

      {/* Sort row */}
      <View style={styles.sortHeader}>
        <Text style={[styles.resultCount, { color: theme.textSecondary }]}>{t('catalog.results', { count: products.length })}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.sortStrip}>
        {SORTS.map((item) => (
          <Chip key={item.value} label={t(item.labelKey)} selected={sort === item.value} onPress={() => setSort(item.value)} icon={sort === item.value ? 'swap-vertical' : undefined} />
        ))}
      </ScrollView>

      {products.length > 0 ? (
        <View style={{ marginTop: spacing.lg }}>
          <ProductGrid
            products={products}
            categories={data.categories}
            favorites={data.favorites}
            onOpen={openProduct}
            onToggleFavorite={onToggleFavorite}
          />
        </View>
      ) : (
        <EmptyState icon="search-outline" title={t('catalog.empty')} text={t('catalog.emptyHint')} actionLabel={t('common.reset')} onAction={resetFilters} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bleed: {
    marginHorizontal: -20,
    marginTop: spacing.lg,
  },
  categoryStrip: {
    paddingHorizontal: 20,
    gap: 12,
    alignItems: 'center',
    paddingBottom: 4,
  },
  allTile: {
    width: 96,
    height: 136,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortHeader: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultCount: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
  },
  sortStrip: {
    marginTop: spacing.sm,
    paddingHorizontal: 20,
    gap: 8,
  },
});
