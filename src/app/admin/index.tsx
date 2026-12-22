import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import { AdminGuard } from '@/components/domain/AdminGuard';
import { Badge, GlassSurface, PressableScale, SectionHeader, type IconName } from '@/components/ui/Glass';
import { InlineNotice, PageHeader, Screen } from '@/components/ui/Layout';
import { useApp } from '@/context/AppContext';
import { fonts, spacing } from '@/theme';

interface AdminLink {
  icon: IconName;
  title: string;
  subtitle: string;
  route: string;
  count?: number;
}

export default function AdminDashboardScreen() {
  const { theme, t, data, repo, refresh, refreshing } = useApp();
  const [pendingReviews, setPendingReviews] = useState(0);

  useEffect(() => {
    let cancelled = false;
    if (!repo) return;
    repo
      .getReviews(true)
      .then((list) => {
        if (!cancelled) setPendingReviews(list.filter((item) => item.status === 'pending').length);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [repo, data.reviews]);

  const tiles: { icon: IconName; label: string; value: string; color: string }[] = [
    { icon: 'cube-outline', label: t('admin.productsCount'), value: String(data.products.length), color: theme.primary },
    { icon: 'grid-outline', label: t('admin.categoriesCount'), value: String(data.categories.length), color: theme.info },
    { icon: 'receipt-outline', label: t('admin.ordersCount'), value: String(data.orders.length), color: theme.secondary },
    { icon: 'people-outline', label: t('stats.customers'), value: String(data.customers.length), color: theme.success },
    { icon: 'hammer-outline', label: t('admin.mastersCount'), value: String(data.masters.length), color: theme.warning },
    { icon: 'chatbubble-ellipses-outline', label: t('admin.reviewsPending'), value: String(pendingReviews), color: theme.danger },
  ];

  const links: AdminLink[] = [
    { icon: 'receipt-outline', title: t('admin.openOrders'), subtitle: t('admin.openOrdersSub'), route: '/orders', count: data.orders.filter((order) => order.status === 'new').length },
    { icon: 'cube-outline', title: t('admin.products'), subtitle: t('admin.productsSub'), route: '/admin/products', count: data.products.length },
    { icon: 'grid-outline', title: t('admin.categories'), subtitle: t('admin.categoriesSub'), route: '/admin/categories', count: data.categories.length },
    { icon: 'calculator-outline', title: t('admin.materials'), subtitle: t('admin.materialsSub'), route: '/admin/materials' },
    { icon: 'people-outline', title: t('admin.team'), subtitle: t('admin.teamSub'), route: '/admin/team', count: pendingReviews || undefined },
    { icon: 'settings-outline', title: t('admin.settings'), subtitle: t('admin.settingsSub'), route: '/admin/settings', count: data.banners.length },
  ];

  return (
    <AdminGuard title={t('admin.title')} subtitle={t('admin.subtitle')}>
      <Screen
        edges={['top', 'bottom', 'left', 'right']}
        bottomPadding={40}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.primary} colors={[theme.primary]} />}
      >
        <PageHeader title={t('admin.title')} subtitle={t('admin.subtitle')} />

        <View style={styles.tiles}>
          {tiles.map((tile) => (
            <GlassSurface key={tile.label} style={styles.tile} contentStyle={styles.tileContent}>
              <View style={[styles.tileIcon, { backgroundColor: tile.color + '22' }]}>
                <Ionicons name={tile.icon} size={18} color={tile.color} />
              </View>
              <Text style={[styles.tileValue, { color: theme.text }]}>{tile.value}</Text>
              <Text style={[styles.tileLabel, { color: theme.textSecondary }]} numberOfLines={2}>
                {tile.label}
              </Text>
            </GlassSurface>
          ))}
        </View>

        <SectionHeader title={t('admin.quickActions')} style={{ marginTop: spacing.xxl }} />
        <GlassSurface style={{ marginTop: spacing.md }} contentStyle={styles.linksCard}>
          {links.map((link, index) => (
            <PressableScale key={link.route} onPress={() => router.push(link.route as never)} accessibilityLabel={link.title} style={{ width: '100%' }}>
              <View style={[styles.linkRow, index < links.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.divider }]}>
                <View style={[styles.linkIcon, { backgroundColor: theme.primarySoft }]}>
                  <Ionicons name={link.icon} size={19} color={theme.primary} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.linkTitle, { color: theme.text }]}>{link.title}</Text>
                  <Text style={[styles.linkSubtitle, { color: theme.textSecondary }]}>{link.subtitle}</Text>
                </View>
                {typeof link.count === 'number' && link.count > 0 ? <Badge label={String(link.count)} tone="primary" /> : null}
                <Ionicons name="chevron-forward" size={17} color={theme.textTertiary} />
              </View>
            </PressableScale>
          ))}
        </GlassSurface>

        <View style={{ marginTop: spacing.xl }}>
          <InlineNotice icon="shield-checkmark-outline" text={t('profile.securityNote')} />
        </View>
      </Screen>
    </AdminGuard>
  );
}

const styles = StyleSheet.create({
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    width: '48.5%',
    flexGrow: 1,
  },
  tileContent: {
    padding: 14,
    gap: 4,
  },
  tileIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  tileValue: {
    fontFamily: fonts.bold,
    fontSize: 23,
    lineHeight: 29,
    letterSpacing: -0.5,
  },
  tileLabel: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
  },
  linksCard: {
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  linkIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkTitle: {
    fontFamily: fonts.semibold,
    fontSize: 14.5,
  },
  linkSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
  },
});
