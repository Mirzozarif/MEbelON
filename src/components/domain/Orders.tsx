import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useApp } from '@/context/AppContext';
import { statusKey } from '@/i18n';
import { fonts, radius, spacing, statusTone } from '@/theme';
import type { Order, PortfolioProject, Review } from '@/types';
import { formatDate, formatMoney, orderBalance, orderPaid, orderTotal } from '@/utils/format';
import { localize } from '@/utils/text';
import { Badge, GlassSurface, PressableScale } from '../ui/Glass';
import { Avatar, Photo } from '../ui/Media';

export function StatusBadge({ status, style }: { status: Order['status']; style?: StyleProp<ViewStyle> }) {
  const { t } = useApp();
  return <Badge label={t(statusKey(status))} tone={statusTone(status)} style={style} />;
}

export function Stars({ rating, size = 15 }: { rating: number; size?: number }) {
  const { theme } = useApp();
  return (
    <View style={{ flexDirection: 'row', gap: 2 }} accessibilityLabel={`${rating}/5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Ionicons key={star} name={star <= rating ? 'star' : 'star-outline'} size={size} color={star <= rating ? '#C98B2B' : theme.textTertiary} />
      ))}
    </View>
  );
}

interface OrderCardProps {
  order: Order;
  onPress: () => void;
  showCustomer?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function OrderCard({ order, onPress, showCustomer = false, style }: OrderCardProps) {
  const { theme, language, t } = useApp();
  const total = orderTotal(order);
  const balance = orderBalance(order);
  const paid = orderPaid(order);
  return (
    <PressableScale onPress={onPress} style={style} accessibilityLabel={`${order.orderNumber} — ${order.description}`}>
      <GlassSurface contentStyle={styles.orderCard}>
        <View style={styles.orderTop}>
          <Text style={[styles.orderNumber, { color: theme.primary }]}>{order.orderNumber}</Text>
          <StatusBadge status={order.status} />
        </View>
        <Text style={[styles.orderDescription, { color: theme.text }]} numberOfLines={2}>
          {order.description}
        </Text>
        {showCustomer ? (
          <View style={styles.customerRow}>
            <Avatar name={order.customerName} uri={null} size={30} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.customerName, { color: theme.text }]} numberOfLines={1}>
                {order.customerName}
              </Text>
              <Text style={[styles.customerMeta, { color: theme.textSecondary }]} numberOfLines={1}>
                {order.customerPhone}
              </Text>
            </View>
          </View>
        ) : null}
        <View style={[styles.orderFinance, { borderTopColor: theme.divider }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.financeLabel, { color: theme.textTertiary }]}>{order.finalPrice !== null ? t('order.finalPrice') : t('order.estimatedPrice')}</Text>
            <Text style={[styles.financeValue, { color: theme.text }]}>{formatMoney(total, language)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.financeLabel, { color: theme.textTertiary }]}>{t('order.balance')}</Text>
            <Text style={[styles.financeValue, { color: balance && balance > 0 ? theme.danger : theme.success }]}>
              {balance === null ? '—' : formatMoney(balance, language)}
            </Text>
          </View>
          {order.productionDeadline ? (
            <View style={{ flex: 1 }}>
              <Text style={[styles.financeLabel, { color: theme.textTertiary }]}>{t('order.deadline')}</Text>
              <Text style={[styles.financeValueSmall, { color: theme.text }]}>{formatDate(order.productionDeadline, language)}</Text>
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              <Text style={[styles.financeLabel, { color: theme.textTertiary }]}>{t('order.createdAt')}</Text>
              <Text style={[styles.financeValueSmall, { color: theme.text }]}>{formatDate(order.createdAt, language)}</Text>
            </View>
          )}
          <Ionicons name="chevron-forward" size={18} color={theme.textTertiary} style={{ alignSelf: 'center' }} />
        </View>
        {!showCustomer && paid > 0 && balance !== null && balance > 0 ? (
          <Text style={[styles.paidNote, { color: theme.textSecondary }]}>
            {t('order.paid')}: {formatMoney(paid, language)}
          </Text>
        ) : null}
      </GlassSurface>
    </PressableScale>
  );
}

export function ReviewCard({ review, showStatus = false, style }: { review: Review; showStatus?: boolean; style?: StyleProp<ViewStyle> }) {
  const { theme, language, t } = useApp();
  const tone: 'success' | 'warning' | 'danger' = review.status === 'approved' ? 'success' : review.status === 'rejected' ? 'danger' : 'warning';
  return (
    <GlassSurface style={style} contentStyle={styles.reviewCard}>
      <View style={styles.reviewTop}>
        <Avatar name={review.customerName} size={38} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.reviewName, { color: theme.text }]}>{t('review.leftBy', { name: review.customerName })}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Stars rating={review.rating} size={13} />
            <Text style={[styles.reviewDate, { color: theme.textTertiary }]}>{formatDate(review.createdAt, language)}</Text>
          </View>
        </View>
        {showStatus ? (
          <Badge
            label={t(`review.status.${review.status}` as 'review.status.pending')}
            tone={tone}
          />
        ) : null}
      </View>
      <Text style={[styles.reviewText, { color: theme.textSecondary }]}>{review.text}</Text>
    </GlassSurface>
  );
}

interface PortfolioCardProps {
  project: PortfolioProject;
  width: number;
  categoryName?: string;
  onPress?: () => void;
}

export function PortfolioCard({ project, width, categoryName, onPress }: PortfolioCardProps) {
  const { theme, language } = useApp();
  const content = (
    <GlassSurface contentStyle={styles.portfolioContent}>
      <View>
        <Photo uri={project.images[0]} style={styles.portfolioImage} />
        {categoryName ? (
          <View style={[styles.portfolioCategory, { backgroundColor: 'rgba(16,13,10,0.55)' }]}>
            <Text style={styles.portfolioCategoryText}>{categoryName.toUpperCase()}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ paddingHorizontal: 6, paddingBottom: 6, gap: 4 }}>
        <Text style={[styles.portfolioTitle, { color: theme.text }]} numberOfLines={2}>
          {localize(project.title, language)}
        </Text>
        <Text style={[styles.portfolioMeta, { color: theme.textSecondary }]}>
          {formatDate(project.completedAt, language)} · {formatMoney(project.approximatePrice, language)}
        </Text>
      </View>
    </GlassSurface>
  );
  if (!onPress) return <View style={{ width }}>{content}</View>;
  return (
    <PressableScale onPress={onPress} style={{ width }} accessibilityLabel={localize(project.title, language)}>
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  orderCard: {
    padding: 16,
    gap: 10,
  },
  orderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  orderNumber: {
    fontFamily: fonts.bold,
    fontSize: 13,
    letterSpacing: 0.4,
  },
  orderDescription: {
    fontFamily: fonts.semibold,
    fontSize: 15.5,
    lineHeight: 21,
    letterSpacing: -0.2,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  customerName: {
    fontFamily: fonts.medium,
    fontSize: 13.5,
  },
  customerMeta: {
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  orderFinance: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 11,
  },
  financeLabel: {
    fontFamily: fonts.medium,
    fontSize: 10.5,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  financeValue: {
    fontFamily: fonts.bold,
    fontSize: 14.5,
    letterSpacing: -0.2,
  },
  financeValueSmall: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
  },
  paidNote: {
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  reviewCard: {
    padding: 16,
    gap: 10,
  },
  reviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reviewName: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
  },
  reviewDate: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
  },
  reviewText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  portfolioContent: {
    padding: 8,
    gap: 9,
  },
  portfolioImage: {
    width: '100%',
    aspectRatio: 1.28,
    borderRadius: 19,
  },
  portfolioCategory: {
    position: 'absolute',
    left: 10,
    top: 10,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
  },
  portfolioCategoryText: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    letterSpacing: 0.8,
    color: '#FFFFFF',
  },
  portfolioTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.2,
  },
  portfolioMeta: {
    fontFamily: fonts.regular,
    fontSize: 12,
  },
});
