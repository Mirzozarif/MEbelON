import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ProductGrid, discountedPrice } from '@/components/domain/Catalog';
import { Badge, GlassButton, GlassCard, GlassIconButton, SectionHeader } from '@/components/ui/Glass';
import { EmptyState, InlineNotice, PageHeader, Screen } from '@/components/ui/Layout';
import { PhotoPager } from '@/components/ui/Media';
import { useApp } from '@/context/AppContext';
import { RepoError } from '@/data/repository';
import { fonts, radius, spacing } from '@/theme';
import type { Product } from '@/types';
import { formatMoney } from '@/utils/format';
import { localize } from '@/utils/text';

export default function ProductDetailScreen() {
  const { theme, t, language, data, user, repo, isStaff, toggleFavorite, notify, refresh } = useApp();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const product = data.products.find((item) => item.id === id);
  const [busy, setBusy] = useState(false);

  const category = useMemo(() => data.categories.find((item) => item.id === product?.categoryId), [data.categories, product]);
  const materials = useMemo(
    () => (product ? data.materials.filter((material) => material.isActive && product.materialIds.includes(material.id)) : []),
    [data.materials, product],
  );
  const related = useMemo(
    () => (product ? data.products.filter((item) => item.isActive && item.categoryId === product.categoryId && item.id !== product.id).slice(0, 4) : []),
    [data.products, product],
  );

  if (!product || (!product.isActive && !isStaff)) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']}>
        <PageHeader title={t('product.notFound')} />
        <EmptyState icon="cube-outline" title={t('product.notFound')} text={t('product.notFoundText')} actionLabel={t('home.catalogLink')} onAction={() => router.replace('/catalog')} />
      </Screen>
    );
  }

  const isFavorite = data.favorites.includes(product.id);
  const price = discountedPrice(product);
  const categoryName = category ? localize(category.name, language) : undefined;

  const requireAuth = (next: string): boolean => {
    if (user) return true;
    router.push({ pathname: '/sign-in', params: { next } });
    return false;
  };

  const onToggleFavorite = async () => {
    if (!requireAuth(`/product/${product.id}`)) return;
    try {
      const added = await toggleFavorite(product.id);
      notify(added ? t('common.saved') : t('common.deleted'));
    } catch {
      notify(t('common.errorGeneric'), 'error');
    }
  };

  const openBuilder = () => {
    router.push({
      pathname: '/builder',
      params: {
        category: category?.slug ?? '',
        productId: product.id,
        width: String(product.widthCm),
        height: String(product.heightCm),
        depth: String(product.depthCm),
      },
    });
  };

  const requestQuote = async () => {
    const next = `/product/${product.id}`;
    if (!requireAuth(next) || !user || !repo) return;
    setBusy(true);
    try {
      const order = await repo.createOrder({
        customerName: user.fullName,
        customerPhone: user.phone,
        customerAddress: user.address,
        description: `${localize(product.name, language)}, ${product.widthCm} × ${product.heightCm} × ${product.depthCm} ${t('unit.cm')}`,
        categoryId: product.categoryId,
        productId: product.id,
        measurements: { widthCm: product.widthCm, heightCm: product.heightCm, depthCm: product.depthCm },
        specs: {
          color: product.colors[0] ? localize(product.colors[0].name, language) : undefined,
          requirements: product.customizationOptions.map((option) => localize(option, language)).join('; '),
          productName: localize(product.name, language),
        },
        estimatedPrice: price,
        source: 'catalog',
        comments: '',
      });
      await refresh();
      notify(t('product.quoteSent'));
      router.push({ pathname: '/order/[id]', params: { id: order.id } });
    } catch (error) {
      if (error instanceof RepoError && error.code === 'not_authenticated') {
        router.push({ pathname: '/sign-in', params: { next } });
      } else {
        notify(t('common.errorGeneric'), 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={40}>
      <PageHeader
        title={categoryName ?? t('catalog.title')}
        right={<GlassIconButton icon={isFavorite ? 'heart' : 'heart-outline'} onPress={onToggleFavorite} accessibilityLabel={t('catalog.favorites')} tint={isFavorite ? theme.primary : undefined} />}
      />

      <PhotoPager images={product.images} aspectRatio={0.84} />

      <GlassCard style={{ marginTop: spacing.lg }} contentStyle={styles.infoCard}>
        <View style={styles.badgeRow}>
          {categoryName ? <Badge label={categoryName} tone="primary" /> : null}
          {product.discountPercent > 0 ? <Badge label={t('product.discount', { percent: product.discountPercent })} tone="success" icon="pricetag-outline" /> : null}
        </View>
        <Text style={[styles.productName, { color: theme.text }]}>{localize(product.name, language)}</Text>
        <View style={styles.priceRow}>
          <Text style={[styles.price, { color: theme.text }]}>{formatMoney(price, language)}</Text>
          {product.discountPercent > 0 ? <Text style={[styles.oldPrice, { color: theme.textTertiary }]}>{formatMoney(product.startingPrice, language)}</Text> : null}
        </View>
        <Text style={[styles.description, { color: theme.textSecondary }]}>{localize(product.description, language)}</Text>

        <View style={[styles.divider, { backgroundColor: theme.divider }]} />

        <Text style={[styles.blockLabel, { color: theme.text }]}>{t('product.dimensions')}</Text>
        <View style={styles.dimensionRow}>
          {[
            { label: t('product.w'), value: product.widthCm },
            { label: t('product.h'), value: product.heightCm },
            { label: t('product.d'), value: product.depthCm },
          ].map((item) => (
            <View key={item.label} style={[styles.dimensionBox, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
              <Text style={[styles.dimensionValue, { color: theme.text }]}>{item.value}</Text>
              <Text style={[styles.dimensionLabel, { color: theme.textSecondary }]}>{item.label} · {t('builder.dimensions').split(',')[1]?.trim() ?? ''}</Text>
            </View>
          ))}
        </View>

        {materials.length > 0 ? (
          <>
            <Text style={[styles.blockLabel, { color: theme.text }]}>{t('product.materials')}</Text>
            <View style={styles.wrapRow}>
              {materials.map((material) => (
                <View key={material.id} style={[styles.materialChip, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
                  <View style={[styles.swatch, { backgroundColor: material.colorHex, borderColor: theme.borderStrong }]} />
                  <Text style={[styles.materialText, { color: theme.text }]}>{localize(material.name, language)}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {product.colors.length > 0 ? (
          <>
            <Text style={[styles.blockLabel, { color: theme.text }]}>{t('product.colors')}</Text>
            <View style={styles.wrapRow}>
              {product.colors.map((color, index) => (
                <View key={`${color.hex}-${index}`} style={[styles.colorItem, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
                  <View style={[styles.swatch, { backgroundColor: color.hex, borderColor: theme.borderStrong }]} />
                  <Text style={[styles.materialText, { color: theme.text }]}>{localize(color.name, language)}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {product.customizationOptions.length > 0 ? (
          <>
            <Text style={[styles.blockLabel, { color: theme.text }]}>{t('product.customization')}</Text>
            <View style={{ gap: 8 }}>
              {product.customizationOptions.map((option, index) => (
                <View key={index} style={styles.optionRow}>
                  <Ionicons name="checkmark-circle" size={18} color={theme.secondary} />
                  <Text style={[styles.optionText, { color: theme.textSecondary }]}>{localize(option, language)}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        <InlineNotice icon="information-circle-outline" text={t('builder.estimateNote')} />
        <View style={{ gap: 10, marginTop: 4 }}>
          <GlassButton label={busy ? t('builder.submitting') : t('product.quote')} icon="chatbubble-ellipses-outline" onPress={requestQuote} loading={busy} disabled={busy} fullWidth size="lg" />
          <GlassButton label={t('product.builder')} icon="options-outline" variant="glass" onPress={openBuilder} fullWidth />
        </View>
      </GlassCard>

      {related.length > 0 ? (
        <View style={{ marginTop: spacing.xxxl, gap: spacing.lg }}>
          <SectionHeader title={t('product.related')} />
          <ProductGrid
            products={related}
            categories={data.categories}
            favorites={data.favorites}
            onOpen={(item: Product) => router.push({ pathname: '/product/[id]', params: { id: item.id } })}
            onToggleFavorite={async (item: Product) => {
              if (!requireAuth(`/product/${item.id}`)) return;
              try {
                const added = await toggleFavorite(item.id);
                notify(added ? t('common.saved') : t('common.deleted'));
              } catch {
                notify(t('common.errorGeneric'), 'error');
              }
            }}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  infoCard: {
    padding: 20,
    gap: 10,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  productName: {
    fontFamily: fonts.bold,
    fontSize: 29,
    lineHeight: 35,
    letterSpacing: -0.8,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 10,
  },
  price: {
    fontFamily: fonts.bold,
    fontSize: 21,
    letterSpacing: -0.4,
  },
  oldPrice: {
    fontFamily: fonts.medium,
    fontSize: 15,
    textDecorationLine: 'line-through',
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 23,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 6,
  },
  blockLabel: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    letterSpacing: -0.2,
    marginTop: 4,
  },
  dimensionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dimensionBox: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingVertical: 11,
    alignItems: 'center',
    gap: 2,
  },
  dimensionValue: {
    fontFamily: fonts.bold,
    fontSize: 19,
    letterSpacing: -0.3,
  },
  dimensionLabel: {
    fontFamily: fonts.medium,
    fontSize: 10.5,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  materialChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  colorItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  swatch: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
  },
  materialText: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  optionText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
  },
});
