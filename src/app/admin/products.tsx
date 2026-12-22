import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AdminGuard } from '@/components/domain/AdminGuard';
import { discountedPrice } from '@/components/domain/Catalog';
import { TextField } from '@/components/ui/Form';
import { Badge, GlassButton, GlassIconButton, GlassSurface, PressableScale } from '@/components/ui/Glass';
import { EmptyState, InlineNotice, PageHeader, Screen } from '@/components/ui/Layout';
import { Photo } from '@/components/ui/Media';
import { ConfirmModal } from '@/components/ui/Modal';
import { useApp } from '@/context/AppContext';
import { RepoError } from '@/data/repository';
import { fonts, spacing } from '@/theme';
import type { Product } from '@/types';
import { formatMoney } from '@/utils/format';
import { localize } from '@/utils/text';

export default function AdminProductsScreen() {
  const { theme, t, language, data, repo, refresh, notify } = useApp();
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const products = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...data.products].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (!q) return list;
    return list.filter((product) =>
      [localize(product.name, language), localize(product.description, language), product.slug]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [data.products, query, language]);

  const categoryName = (id: string) => {
    const category = data.categories.find((item) => item.id === id);
    return category ? localize(category.name, language) : '—';
  };

  const toggleActive = async (product: Product) => {
    if (!repo) return;
    setBusyId(product.id);
    try {
      await repo.saveProduct({ ...product, isActive: !product.isActive });
      await refresh();
      notify(t('form.saved'));
    } catch (error) {
      if (error instanceof RepoError && error.code === 'not_authorized') notify(t('admin.notAuthorized'), 'error');
      else notify(t('common.errorGeneric'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !repo) return;
    setDeleting(true);
    try {
      await repo.deleteProduct(deleteTarget.id);
      await refresh();
      notify(t('common.deleted'));
      setDeleteTarget(null);
    } catch (error) {
      if (error instanceof RepoError && error.code === 'not_authorized') notify(t('admin.notAuthorized'), 'error');
      else notify(t('common.errorGeneric'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminGuard title={t('admin.products')} subtitle={t('admin.productsSub')}>
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={40}>
        <PageHeader
          title={t('admin.products')}
          subtitle={t('admin.productsSub')}
          right={<GlassButton label={t('admin.newProduct')} icon="add-outline" size="sm" onPress={() => router.push('/admin/product-edit')} />}
        />

        <TextField value={query} onChangeText={setQuery} placeholder={t('common.search')} autoCapitalize="none" returnKeyType="search" />
        <Text style={[styles.count, { color: theme.textSecondary }]}>{t('catalog.results', { count: products.length })}</Text>

        {data.categories.length === 0 ? (
          <View style={{ marginBottom: spacing.md }}>
            <InlineNotice icon="alert-circle-outline" text={t('form.required')} tone="warning" />
          </View>
        ) : null}

        {products.length === 0 ? (
          <EmptyState
            icon="cube-outline"
            title={data.products.length === 0 ? t('home.empty') : t('catalog.empty')}
            actionLabel={data.products.length === 0 ? t('admin.newProduct') : t('common.reset')}
            onAction={data.products.length === 0 ? () => router.push('/admin/product-edit') : () => setQuery('')}
          />
        ) : (
          <View style={{ gap: 10 }}>
            {products.map((product) => {
              const price = discountedPrice(product);
              return (
                <GlassSurface key={product.id} contentStyle={styles.card}>
                  <PressableScale
                    onPress={() => router.push({ pathname: '/admin/product-edit', params: { id: product.id } })}
                    style={styles.main}
                    accessibilityLabel={localize(product.name, language)}
                  >
                    <Photo uri={product.images[0]} style={styles.thumb} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
                        {localize(product.name, language) || product.slug}
                      </Text>
                      <Text style={[styles.meta, { color: theme.textSecondary }]}>
                        {categoryName(product.categoryId)} · {product.widthCm}×{product.heightCm}×{product.depthCm} {t('unit.cm')}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Text style={[styles.price, { color: theme.primary }]}>{formatMoney(price, language)}</Text>
                        {product.discountPercent > 0 ? <Badge label={t('product.discount', { percent: product.discountPercent })} tone="warning" /> : null}
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                        <Badge label={product.isActive ? t('form.active') : t('cat.active')} tone={product.isActive ? 'success' : 'secondary'} icon={product.isActive ? 'eye-outline' : 'eye-off-outline'} />
                        {product.isFeatured ? <Badge label={t('form.featured')} tone="primary" /> : null}
                        {product.isPopular ? <Badge label={t('form.popular')} tone="info" /> : null}
                      </View>
                    </View>
                  </PressableScale>
                  <View style={styles.actions}>
                    <GlassIconButton
                      icon="create-outline"
                      accessibilityLabel={`${t('common.edit')}: ${localize(product.name, language)}`}
                      size={38}
                      iconSize={18}
                      onPress={() => router.push({ pathname: '/admin/product-edit', params: { id: product.id } })}
                    />
                    <GlassIconButton
                      icon={product.isActive ? 'eye-off-outline' : 'eye-outline'}
                      accessibilityLabel={`${t('form.active')}: ${localize(product.name, language)}`}
                      size={38}
                      iconSize={18}
                      onPress={() => toggleActive(product)}
                      disabled={busyId === product.id}
                    />
                    <GlassIconButton
                      icon="trash-outline"
                      accessibilityLabel={`${t('common.delete')}: ${localize(product.name, language)}`}
                      size={38}
                      iconSize={18}
                      tint={theme.danger}
                      onPress={() => setDeleteTarget(product)}
                    />
                  </View>
                </GlassSurface>
              );
            })}
          </View>
        )}

        <ConfirmModal
          visible={Boolean(deleteTarget)}
          title={t('common.delete')}
          message={deleteTarget ? t('form.deleteConfirm', { name: localize(deleteTarget.name, language) || deleteTarget.slug }) : undefined}
          confirmLabel={t('common.delete')}
          destructive
          busy={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      </Screen>
    </AdminGuard>
  );
}

const styles = StyleSheet.create({
  count: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  thumb: {
    width: 68,
    height: 68,
    borderRadius: 16,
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
  price: {
    fontFamily: fonts.bold,
    fontSize: 14.5,
  },
  actions: {
    flexDirection: 'column',
    gap: 6,
  },
});
