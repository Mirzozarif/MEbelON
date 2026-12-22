import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { OrderCard } from '@/components/domain/Orders';
import { Chip, GlassButton, GlassSurface, type IconName } from '@/components/ui/Glass';
import { TextField } from '@/components/ui/Form';
import { EmptyState, LargeTitle, Screen } from '@/components/ui/Layout';
import { useApp } from '@/context/AppContext';
import { statusKey } from '@/i18n';
import { fonts, spacing } from '@/theme';
import { ORDER_STATUSES, type Order, type OrderStatus } from '@/types';
import { formatMoney, orderBalance, orderPaid, orderTotal } from '@/utils/format';

type SortKey = 'new' | 'deadline' | 'amount';

const IN_PROGRESS: OrderStatus[] = ['consultation', 'measurement', 'design_approval', 'production', 'ready', 'installation'];

export default function OrdersScreen() {
  const { theme, t, language, data, user, isStaff, refreshing, refresh } = useApp();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [sort, setSort] = useState<SortKey>('new');

  const stats = useMemo(() => {
    const orders = data.orders;
    return {
      total: orders.length,
      newRequests: orders.filter((order) => order.status === 'new').length,
      inProgress: orders.filter((order) => IN_PROGRESS.includes(order.status)).length,
      completed: orders.filter((order) => order.status === 'completed').length,
      revenue: orders.reduce((sum, order) => sum + orderPaid(order), 0),
      debt: orders.reduce((sum, order) => sum + (orderBalance(order) ?? 0), 0),
      customers: data.customers.length,
    };
  }, [data.orders, data.customers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = data.orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!q) return true;
      return [order.orderNumber, order.customerName, order.customerPhone, order.description].some((value) => value.toLowerCase().includes(q));
    });
    const sorted = [...list];
    if (sort === 'deadline') {
      sorted.sort((a, b) => {
        if (!a.productionDeadline && !b.productionDeadline) return b.createdAt.localeCompare(a.createdAt);
        if (!a.productionDeadline) return 1;
        if (!b.productionDeadline) return -1;
        return a.productionDeadline.localeCompare(b.productionDeadline);
      });
    } else if (sort === 'amount') {
      sorted.sort((a, b) => (orderTotal(b) ?? 0) - (orderTotal(a) ?? 0));
    } else {
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return sorted;
  }, [data.orders, query, statusFilter, sort]);

  const openOrder = (order: Order) => router.push({ pathname: '/order/[id]', params: { id: order.id } });

  if (!user) {
    return (
      <Screen bottomPadding={28}>
        <LargeTitle title={t('orders.title')} subtitle={t('orders.customerSubtitle')} />
        <EmptyState
          icon="receipt-outline"
          title={t('orders.empty')}
          text={t('auth.needAccountText')}
          actionLabel={t('auth.signIn')}
          onAction={() => router.push({ pathname: '/sign-in', params: { next: '/orders' } })}
        />
      </Screen>
    );
  }

  const statTiles: { icon: IconName; label: string; value: string; color: string }[] = [
    { icon: 'mail-unread-outline', label: t('stats.newRequests'), value: String(stats.newRequests), color: theme.info },
    { icon: 'construct-outline', label: t('stats.inProgress'), value: String(stats.inProgress), color: theme.warning },
    { icon: 'checkmark-done-outline', label: t('stats.completed'), value: String(stats.completed), color: theme.success },
    { icon: 'wallet-outline', label: t('stats.revenue'), value: formatMoney(stats.revenue, language), color: theme.primary },
    { icon: 'hourglass-outline', label: t('stats.debt'), value: formatMoney(stats.debt, language), color: theme.danger },
    { icon: 'people-outline', label: t('stats.customers'), value: String(stats.customers), color: theme.secondary },
  ];

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.primary} colors={[theme.primary]} />}
      bottomPadding={28}
    >
      <LargeTitle
        title={isStaff ? t('orders.staffTitle') : t('orders.title')}
        subtitle={isStaff ? t('orders.staffSubtitle') : t('orders.customerSubtitle')}
        right={isStaff ? <GlassButton label={t('orders.newOrder')} icon="add-outline" size="sm" onPress={() => router.push('/order/new')} /> : undefined}
      />

      {isStaff ? (
        <View style={styles.statsGrid}>
          {statTiles.map((tile) => (
            <GlassSurface key={tile.label} style={styles.statTile} contentStyle={styles.statContent}>
              <View style={[styles.statIcon, { backgroundColor: tile.color + '22' }]}>
                <Ionicons name={tile.icon} size={18} color={tile.color} />
              </View>
              <Text style={[styles.statValue, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
                {tile.value}
              </Text>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]} numberOfLines={2}>
                {tile.label}
              </Text>
            </GlassSurface>
          ))}
        </View>
      ) : null}

      <View style={{ marginTop: spacing.lg }}>
        <TextField value={query} onChangeText={setQuery} placeholder={t('orders.searchPlaceholder')} autoCapitalize="none" returnKeyType="search" />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.filterStrip}>
        <Chip label={t('orders.allStatuses')} selected={statusFilter === 'all'} onPress={() => setStatusFilter('all')} />
        {ORDER_STATUSES.map((status) => (
          <Chip key={status} label={t(statusKey(status))} selected={statusFilter === status} onPress={() => setStatusFilter(status)} />
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.filterStrip}>
        <Text style={[styles.sortLabel, { color: theme.textTertiary }]}>{t('catalog.sort').toUpperCase()}</Text>
        <Chip label={t('orders.sortNew')} selected={sort === 'new'} onPress={() => setSort('new')} />
        <Chip label={t('orders.sortDeadline')} selected={sort === 'deadline'} onPress={() => setSort('deadline')} />
        <Chip label={t('orders.sortAmount')} selected={sort === 'amount'} onPress={() => setSort('amount')} />
      </ScrollView>

      <View style={{ marginTop: spacing.lg, gap: 10 }}>
        {filtered.length > 0 ? (
          filtered.map((order) => <OrderCard key={order.id} order={order} showCustomer={isStaff} onPress={() => openOrder(order)} />)
        ) : data.orders.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title={t('orders.empty')}
            text={isStaff ? t('orders.emptyStaff') : t('orders.emptyCustomer')}
            actionLabel={isStaff ? undefined : t('home.builderCta')}
            onAction={isStaff ? undefined : () => router.push('/builder')}
          />
        ) : (
          <EmptyState icon="search-outline" title={t('orders.noResults')} actionLabel={t('common.reset')} onAction={() => { setQuery(''); setStatusFilter('all'); setSort('new'); }} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statTile: {
    width: '48.5%',
    flexGrow: 1,
  },
  statContent: {
    padding: 14,
    gap: 4,
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  statValue: {
    fontFamily: fonts.bold,
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.5,
  },
  statLabel: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
  },
  bleed: {
    marginHorizontal: -20,
    marginTop: spacing.md,
  },
  filterStrip: {
    paddingHorizontal: 20,
    gap: 8,
    alignItems: 'center',
  },
  sortLabel: {
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 0.9,
    marginRight: 2,
  },
});
