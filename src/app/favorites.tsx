import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { ProductGrid } from '@/components/domain/Catalog';
import { EmptyState, PageHeader, Screen } from '@/components/ui/Layout';
import { useApp } from '@/context/AppContext';
import { fonts, spacing } from '@/theme';
import type { Product } from '@/types';

export default function FavoritesScreen() {
  const { theme, t, data, user, toggleFavorite, notify } = useApp();
  const favorites = data.products.filter((product) => data.favorites.includes(product.id));

  const onToggle = async (product: Product) => {
    try {
      await toggleFavorite(product.id);
    } catch {
      notify(t('common.errorGeneric'), 'error');
    }
  };

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={40}>
      <PageHeader title={t('catalog.favorites')} subtitle={t('catalog.favoritesSub')} />

      {!user ? (
        <EmptyState
          icon="heart-outline"
          title={t('auth.needAccount')}
          text={t('catalog.favoritesEmptyHint')}
          actionLabel={t('auth.signIn')}
          onAction={() => router.push({ pathname: '/sign-in', params: { next: '/favorites' } })}
        />
      ) : favorites.length === 0 ? (
        <EmptyState
          icon="heart-outline"
          title={t('catalog.favoritesEmpty')}
          text={t('catalog.favoritesEmptyHint')}
          actionLabel={t('home.catalogLink')}
          onAction={() => router.push('/catalog')}
        />
      ) : (
        <>
          <Text style={[styles.count, { color: theme.textSecondary }]}>{t('catalog.results', { count: favorites.length })}</Text>
          <ProductGrid
            products={favorites}
            categories={data.categories}
            favorites={data.favorites}
            onOpen={(product) => router.push({ pathname: '/product/[id]', params: { id: product.id } })}
            onToggleFavorite={onToggle}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  count: {
    fontFamily: fonts.medium,
    fontSize: 13,
    marginBottom: spacing.md,
  },
});
