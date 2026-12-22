import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, GlassButton, GlassSurface, PressableScale, type IconName } from '@/components/ui/Glass';
import { EmptyState, PageHeader, Screen } from '@/components/ui/Layout';
import { useApp } from '@/context/AppContext';
import { fonts } from '@/theme';
import type { AppNotification, NotificationType } from '@/types';
import { formatDate } from '@/utils/format';
import { localize } from '@/utils/text';

const TYPE_ICON: Record<NotificationType, IconName> = {
  new_order: 'briefcase-outline',
  status: 'git-branch-outline',
  payment: 'cash-outline',
  offer: 'pricetag-outline',
  system: 'information-circle-outline',
};

export default function NotificationsScreen() {
  const { theme, t, language, data, user, repo, refresh, notify } = useApp();
  const [busy, setBusy] = useState<string | null>(null);

  const notifications = useMemo(
    () => [...data.notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [data.notifications],
  );
  const unread = notifications.filter((item) => !item.isRead).length;

  const openNotification = async (item: AppNotification) => {
    if (!repo) return;
    setBusy(item.id);
    try {
      if (!item.isRead) {
        await repo.markNotificationRead(item.id);
        await refresh();
      }
      if (item.orderId) {
        const exists = data.orders.some((order) => order.id === item.orderId);
        if (exists) router.push({ pathname: '/order/[id]', params: { id: item.orderId } });
        else notify(t('order.notFound'), 'info');
      }
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const markAll = async () => {
    if (!repo) return;
    setBusy('all');
    try {
      await repo.markAllNotificationsRead();
      await refresh();
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setBusy(null);
    }
  };

  if (!user) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={32}>
        <PageHeader title={t('notif.title')} />
        <EmptyState
          icon="notifications-outline"
          title={t('auth.needAccount')}
          text={t('auth.subtitleSignIn')}
          actionLabel={t('auth.signIn')}
          onAction={() => router.push({ pathname: '/sign-in', params: { next: '/notifications' } })}
        />
      </Screen>
    );
  }

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={40}>
      <PageHeader
        title={t('notif.title')}
        subtitle={t('notif.subtitle')}
        right={unread > 0 ? <GlassButton label={t('notif.markAll')} icon="checkmark-done-outline" size="sm" variant="glass" onPress={markAll} loading={busy === 'all'} disabled={Boolean(busy)} /> : undefined}
      />

      {notifications.length === 0 ? (
        <EmptyState icon="notifications-off-outline" title={t('notif.empty')} />
      ) : (
        <View style={{ gap: 10 }}>
          {notifications.map((item) => {
            const isUnread = !item.isRead;
            return (
              <PressableScale key={item.id} onPress={() => openNotification(item)} disabled={busy === item.id} accessibilityLabel={localize(item.title, language)}>
                <GlassSurface
                  style={isUnread ? { borderColor: theme.primary + '66' } : undefined}
                  contentStyle={styles.card}
                >
                  <View style={[styles.iconWrap, { backgroundColor: isUnread ? theme.primarySoft : theme.chip }]}>
                    <Ionicons name={TYPE_ICON[item.type] ?? 'notifications-outline'} size={19} color={isUnread ? theme.primary : theme.textSecondary} />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.titleRow}>
                      <Text style={[styles.title, { color: theme.text }, isUnread && { fontFamily: fonts.bold }]} numberOfLines={2}>
                        {localize(item.title, language)}
                      </Text>
                      {isUnread ? <View style={[styles.unreadDot, { backgroundColor: theme.primary }]} /> : null}
                    </View>
                    <Text style={[styles.body, { color: theme.textSecondary }]}>{localize(item.body, language)}</Text>
                    <View style={styles.metaRow}>
                      <Text style={[styles.date, { color: theme.textTertiary }]}>{formatDate(item.createdAt, language, true)}</Text>
                      {item.orderId ? <Badge label={t('notif.orderLink')} tone="primary" icon="arrow-forward-outline" /> : null}
                    </View>
                  </View>
                </GlassSurface>
              </PressableScale>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  title: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 14.5,
    lineHeight: 20,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 2,
  },
  date: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
  },
});
