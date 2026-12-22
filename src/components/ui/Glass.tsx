import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { useApp } from '@/context/AppContext';
import { fonts, radius, spacing, toneColors, type StatusTone } from '@/theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

function canUseNativeGlass(): boolean {
  if (Platform.OS !== 'ios') return false;
  try {
    return Boolean(isLiquidGlassAvailable() && isGlassEffectAPIAvailable());
  } catch {
    return false;
  }
}

interface GlassSurfaceProps extends ViewProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  radius?: number;
  variant?: 'regular' | 'clear';
  elevated?: boolean;
  tintColor?: string;
  isInteractive?: boolean;
}

/**
 * Liquid Glass surface.
 * iOS 26+: native UIVisualEffectView through expo-glass-effect.
 * Web / older iOS: blur layer + translucent tint. Android: translucent fallback.
 */
export function GlassSurface({
  children,
  style,
  contentStyle,
  radius: cornerRadius = radius.lg,
  variant = 'regular',
  elevated = false,
  tintColor,
  isInteractive = false,
  ...rest
}: GlassSurfaceProps) {
  const { theme, isDark } = useApp();
  const native = canUseNativeGlass();

  if (native) {
    return (
      <GlassView
        glassEffectStyle={variant}
        colorScheme={isDark ? 'dark' : 'light'}
        tintColor={tintColor}
        isInteractive={isInteractive}
        style={[{ borderRadius: cornerRadius }, style]}
        {...rest}
      >
        <View style={contentStyle}>{children}</View>
      </GlassView>
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        {
          borderRadius: cornerRadius,
          borderColor: theme.glassBorder,
          backgroundColor: tintColor ?? theme.surface,
          shadowColor: theme.shadow,
        },
        elevated && styles.elevated,
        style,
      ]}
      {...rest}
    >
      <BlurView
        tint={isDark ? 'dark' : 'light'}
        intensity={Platform.OS === 'web' ? 34 : 26}
        style={[StyleSheet.absoluteFill, { borderRadius: cornerRadius }]}
      />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: cornerRadius, backgroundColor: tintColor ?? theme.glassTint }]} />
      <View style={contentStyle}>{children}</View>
    </View>
  );
}

export function GlassCard({ children, style, contentStyle, ...rest }: GlassSurfaceProps) {
  return (
    <GlassSurface style={style} contentStyle={contentStyle} {...rest}>
      {children}
    </GlassSurface>
  );
}

interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
}

export function PressableScale({ children, style, pressedStyle, disabled, ...rest }: PressableScaleProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [
        style,
        pressed && !disabled ? [styles.pressed, pressedStyle] : null,
        disabled ? styles.disabled : null,
      ]}
      {...rest}
    >
      {children}
    </Pressable>
  );
}

type ButtonVariant = 'primary' | 'glass' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface GlassButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const buttonPadding: Record<ButtonSize, { v: number; h: number; fontSize: number; icon: number }> = {
  sm: { v: 9, h: 14, fontSize: 13, icon: 16 },
  md: { v: 13, h: 20, fontSize: 15, icon: 18 },
  lg: { v: 16, h: 24, fontSize: 16, icon: 20 },
};

export function GlassButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  loading = false,
  fullWidth = false,
  style,
  accessibilityLabel,
}: GlassButtonProps) {
  const { theme } = useApp();
  const sizes = buttonPadding[size];
  const inactive = disabled || loading;
  const fg = variant === 'primary' ? theme.onPrimary : variant === 'danger' ? '#FFFFFF' : variant === 'ghost' ? theme.primary : theme.text;

  const content = (
    <>
      {icon ? <Ionicons name={loading ? 'hourglass-outline' : icon} size={sizes.icon} color={fg} /> : null}
      <Text style={{ fontFamily: fonts.semibold, fontSize: sizes.fontSize, color: fg, letterSpacing: -0.1 }} numberOfLines={1}>
        {label}
      </Text>
    </>
  );

  if (variant === 'glass') {
    return (
      <PressableScale
        onPress={onPress}
        disabled={inactive}
        accessibilityLabel={accessibilityLabel ?? label}
        style={[fullWidth && styles.fullWidth, style]}
      >
        <GlassSurface
          radius={radius.pill}
          isInteractive
          contentStyle={[styles.buttonContent, { paddingVertical: sizes.v, paddingHorizontal: sizes.h }]}
        >
          {content}
        </GlassSurface>
      </PressableScale>
    );
  }

  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.buttonContent,
        {
          paddingVertical: sizes.v,
          paddingHorizontal: sizes.h,
          borderRadius: radius.pill,
          backgroundColor: variant === 'primary' ? theme.primary : variant === 'danger' ? theme.danger : 'transparent',
        },
        variant === 'primary' && { shadowColor: theme.shadow, shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {content}
    </PressableScale>
  );
}

interface GlassIconButtonProps {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  size?: number;
  iconSize?: number;
  tint?: string;
  variant?: 'glass' | 'plain';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function GlassIconButton({
  icon,
  onPress,
  accessibilityLabel,
  size = 44,
  iconSize = 21,
  tint,
  variant = 'glass',
  disabled = false,
  style,
}: GlassIconButtonProps) {
  const { theme } = useApp();
  if (variant === 'plain') {
    return (
      <PressableScale
        onPress={onPress}
        disabled={disabled}
        accessibilityLabel={accessibilityLabel}
        style={[styles.iconPlain, { width: size, height: size }, style]}
      >
        <Ionicons name={icon} size={iconSize} color={tint ?? theme.text} />
      </PressableScale>
    );
  }
  return (
    <PressableScale onPress={onPress} disabled={disabled} accessibilityLabel={accessibilityLabel} style={style}>
      <GlassSurface radius={size / 2} isInteractive contentStyle={[styles.iconGlass, { width: size, height: size, borderRadius: size / 2 }]}>
        <Ionicons name={icon} size={iconSize} color={tint ?? theme.text} />
      </GlassSurface>
    </PressableScale>
  );
}

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}

export function Chip({ label, selected = false, onPress, icon, style }: ChipProps) {
  const { theme } = useApp();
  const foreground = selected ? theme.onChipActive : theme.text;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.chipActive : theme.chip,
          borderColor: selected ? theme.chipActive : theme.glassBorder,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={15} color={foreground} /> : null}
      <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: foreground }}>{label}</Text>
    </PressableScale>
  );
}

export function Badge({ label, tone = 'secondary', icon, style }: { label: string; tone?: StatusTone; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const { theme } = useApp();
  const colors = toneColors(theme, tone);
  return (
    <View style={[styles.badge, { backgroundColor: colors.bg }, style]}>
      {icon ? <Ionicons name={icon} size={12} color={colors.fg} /> : null}
      <Text style={{ fontFamily: fonts.semibold, fontSize: 11.5, color: colors.fg, letterSpacing: 0.1 }}>{label}</Text>
    </View>
  );
}

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function SectionHeader({ title, subtitle, actionLabel, onAction, style }: SectionHeaderProps) {
  const { theme } = useApp();
  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={styles.sectionTitles}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <PressableScale onPress={onAction} accessibilityLabel={actionLabel} style={[styles.sectionAction, { backgroundColor: theme.glassTint, borderColor: theme.glassBorder }]}>
          <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.primary }}>{actionLabel}</Text>
          <Ionicons name="chevron-forward" size={14} color={theme.primary} />
        </PressableScale>
      ) : null}
    </View>
  );
}

interface AppTextProps extends TextProps {
  variant?: 'title' | 'heading' | 'subheading' | 'body' | 'label' | 'caption' | 'tiny';
  color?: string;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';
  style?: StyleProp<TextStyle>;
}

/** Single text primitive so typography scales consistently across screens. */
export function AppText({ variant = 'body', color, weight, style, children, ...rest }: AppTextProps) {
  const { theme } = useApp();
  const variantStyle: Record<NonNullable<AppTextProps['variant']>, TextStyle> = {
    title: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 38, letterSpacing: -0.9 },
    heading: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.6 },
    subheading: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.3 },
    body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
    label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
    caption: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18 },
    tiny: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 15, letterSpacing: 0.2 },
  };
  const family = weight ? fonts[weight] : undefined;
  return (
    <Text
      style={[variantStyle[variant], { color: color ?? theme.text }, family ? { fontFamily: family } : null, style]}
      {...rest}
    >
      {children}
    </Text>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const { theme } = useApp();
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: theme.divider }, style]} />;
}

const styles = StyleSheet.create({
  fallback: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  elevated: {
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 5,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.45,
  },
  fullWidth: {
    width: '100%',
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  iconPlain: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  iconGlass: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  sectionTitles: {
    flex: 1,
    gap: 3,
  },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.5,
  },
  sectionSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  sectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 7,
    paddingLeft: 12,
    paddingRight: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
});
