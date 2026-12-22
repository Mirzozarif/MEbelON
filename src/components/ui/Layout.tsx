import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';

import { useApp } from '@/context/AppContext';
import { CONTENT_MAX_WIDTH, fonts, radius, spacing } from '@/theme';
import { GlassButton, GlassSurface, type IconName } from './Glass';

export function AmbientBackground() {
  const { theme } = useApp();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={[theme.background, theme.backgroundAlt, theme.background]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <View style={[styles.blob, { backgroundColor: theme.blobA, top: -120, right: -90, width: 330, height: 330 }]} />
      <View style={[styles.blob, { backgroundColor: theme.blobB, top: 320, left: -150, width: 360, height: 360 }]} />
      <View style={[styles.blob, { backgroundColor: theme.blobC, bottom: -100, right: -80, width: 300, height: 300 }]} />
    </View>
  );
}

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  bottomPadding?: number;
}

/** Common page shell: ambient background, safe area, responsive max width and scrolling. */
export function Screen({ children, scroll = true, edges = ['top', 'left', 'right'], contentContainerStyle, style, refreshControl, bottomPadding = 36 }: ScreenProps) {
  const { theme } = useApp();
  return (
    <View style={[{ flex: 1, backgroundColor: theme.background }, style]}>
      <AmbientBackground />
      <SafeAreaView edges={edges} style={styles.safeArea}>
        {scroll ? (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }, contentContainerStyle]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.fill, styles.scrollContent, { paddingBottom: bottomPadding }, contentContainerStyle]}>{children}</View>
        )}
      </SafeAreaView>
    </View>
  );
}

interface LargeTitleProps {
  title: string;
  subtitle?: string;
  kicker?: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function LargeTitle({ title, subtitle, kicker, right, style }: LargeTitleProps) {
  const { theme } = useApp();
  return (
    <View style={[styles.largeTitle, style]}>
      <View style={styles.largeTitleText}>
        {kicker ? <Text style={[styles.kicker, { color: theme.primary }]}>{kicker.toUpperCase()}</Text> : null}
        <Text style={[styles.titleText, { color: theme.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  );
}

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
  backLabel?: string;
}

/** Compact header for pushed screens (product, order, admin editors). */
export function PageHeader({ title, subtitle, right, onBack, backLabel }: PageHeaderProps) {
  const { theme, t } = useApp();
  const handleBack = () => {
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  return (
    <View style={[styles.pageHeader, { borderBottomColor: theme.divider }]}>
      <GlassButton label={backLabel ?? t('common.back')} variant="ghost" size="sm" icon="chevron-back" onPress={handleBack} style={styles.backButton} />
      <View style={styles.pageHeaderText}>
        <Text style={[styles.pageHeaderTitle, { color: theme.text }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.pageHeaderSubtitle, { color: theme.textSecondary }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  );
}

interface EmptyStateProps {
  icon: IconName;
  title: string;
  text?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

export function EmptyState({ icon, title, text, actionLabel, onAction, compact = false }: EmptyStateProps) {
  const { theme } = useApp();
  return (
    <GlassSurface style={[styles.emptyCard, compact && { paddingVertical: 24 }]} contentStyle={styles.emptyContent}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.primarySoft }]}>
        <Ionicons name={icon} size={28} color={theme.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.text }]}>{title}</Text>
      {text ? <Text style={[styles.emptyText, { color: theme.textSecondary }]}>{text}</Text> : null}
      {actionLabel && onAction ? <GlassButton label={actionLabel} onPress={onAction} variant="glass" size="sm" style={{ marginTop: spacing.md }} /> : null}
    </GlassSurface>
  );
}

export function LoadingView({ label }: { label: string }) {
  const { theme } = useApp();
  return (
    <View style={[styles.loading, { backgroundColor: theme.background }]}>
      <AmbientBackground />
      <ActivityIndicator color={theme.primary} size="large" />
      <Text style={{ color: theme.textSecondary, fontFamily: fonts.medium, fontSize: 14 }}>{label}</Text>
    </View>
  );
}

export function ToastHost() {
  const { toast, clearToast, theme } = useApp();
  const insets = useSafeAreaInsets();
  if (!toast) return null;
  const toneColor = toast.tone === 'error' ? theme.danger : toast.tone === 'info' ? theme.info : theme.success;
  return (
    <View pointerEvents="box-none" style={[styles.toastWrap, { top: insets.top + 10 }]}>
      <Pressable onPress={clearToast} accessibilityRole="button" accessibilityLabel={toast.message}>
        <GlassSurface radius={radius.pill} elevated contentStyle={[styles.toast, { paddingRight: 18 }]}>
          <View style={[styles.toastDot, { backgroundColor: toneColor }]} />
          <Text style={[styles.toastText, { color: theme.text }]}>{toast.message}</Text>
        </GlassSurface>
      </Pressable>
    </View>
  );
}

export function InlineNotice({ icon = 'information-circle-outline', text, tone = 'info' }: { icon?: IconName; text: string; tone?: 'info' | 'warning' | 'error' | 'success' }) {
  const { theme } = useApp();
  const color = tone === 'error' ? theme.danger : tone === 'warning' ? theme.warning : tone === 'success' ? theme.success : theme.info;
  const bg = tone === 'error' ? theme.dangerSoft : tone === 'warning' ? theme.warningSoft : tone === 'success' ? theme.successSoft : theme.infoSoft;
  return (
    <View style={[styles.notice, { backgroundColor: bg, borderColor: color + '33' }]}>
      <Ionicons name={icon} size={18} color={color} style={{ marginTop: 1 }} />
      <Text style={[styles.noticeText, { color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  fill: {
    flex: 1,
  },
  scrollContent: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  blob: {
    position: 'absolute',
    borderRadius: 999,
  },
  largeTitle: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  largeTitleText: {
    flex: 1,
    gap: 6,
  },
  kicker: {
    fontFamily: fonts.bold,
    fontSize: 11,
    letterSpacing: 1.5,
  },
  titleText: {
    fontFamily: fonts.bold,
    fontSize: Platform.OS === 'web' ? 34 : 32,
    lineHeight: Platform.OS === 'web' ? 40 : 38,
    letterSpacing: -0.9,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 14.5,
    lineHeight: 21,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    marginBottom: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    paddingHorizontal: 6,
    paddingVertical: 8,
    marginLeft: -8,
  },
  pageHeaderText: {
    flex: 1,
    gap: 2,
  },
  pageHeaderTitle: {
    fontFamily: fonts.semibold,
    fontSize: 16.5,
    letterSpacing: -0.2,
  },
  pageHeaderSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  emptyCard: {
    marginTop: spacing.sm,
  },
  emptyContent: {
    alignItems: 'center',
    paddingVertical: 34,
    paddingHorizontal: 26,
    gap: spacing.sm,
  },
  emptyIcon: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    fontFamily: fonts.semibold,
    fontSize: 18,
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 360,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  toastWrap: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 1000,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingLeft: 16,
    maxWidth: 460,
  },
  toastDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  toastText: {
    fontFamily: fonts.medium,
    fontSize: 13.5,
    lineHeight: 19,
    flexShrink: 1,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  noticeText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
    flex: 1,
  },
});
