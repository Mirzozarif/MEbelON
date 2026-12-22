import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useApp } from '@/context/AppContext';
import { fonts, radius, spacing } from '@/theme';
import type { LocalizedText } from '@/types';
import { GlassIconButton, GlassSurface, PressableScale, type IconName } from './Glass';

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  optionalLabel?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: TextInputProps['style'];
}

export function TextField({
  label,
  hint,
  error,
  required,
  optionalLabel,
  containerStyle,
  inputStyle,
  multiline,
  editable = true,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const { theme } = useApp();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.fieldWrap, containerStyle]}>
      {label ? (
        <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
          {label}
          {required ? <Text style={{ color: theme.primary }}> *</Text> : null}
          {optionalLabel ? <Text style={{ color: theme.textTertiary }}> · {optionalLabel}</Text> : null}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={theme.textTertiary}
        selectionColor={theme.primary}
        editable={editable}
        multiline={multiline}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.input,
            borderColor: error ? theme.danger : focused ? theme.primary : theme.glassBorder,
            borderWidth: focused || error ? 1.5 : 1,
            minHeight: multiline ? 100 : 50,
            paddingTop: multiline ? 14 : 0,
            textAlignVertical: multiline ? 'top' : 'center',
            opacity: editable ? 1 : 0.55,
          },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          inputStyle,
        ]}
        {...rest}
      />
      {error ? <Text style={[styles.helper, { color: theme.danger }]}>{error}</Text> : null}
      {!error && hint ? <Text style={[styles.helper, { color: theme.textTertiary }]}>{hint}</Text> : null}
    </View>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  subtitle?: string;
  icon?: IconName;
  color?: string;
}

interface SelectFieldProps {
  label?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

export function SelectField({ label, value, options, onChange, placeholder, error, hint, disabled, containerStyle }: SelectFieldProps) {
  const { theme, t } = useApp();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return (
    <View style={[styles.fieldWrap, containerStyle]}>
      {label ? <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>{label}</Text> : null}
      <PressableScale
        onPress={() => !disabled && setOpen(true)}
        disabled={disabled}
        accessibilityLabel={label ? `${label}: ${selected?.label ?? placeholder ?? ''}` : undefined}
        style={[
          styles.select,
          { backgroundColor: theme.input, borderColor: error ? theme.danger : theme.glassBorder, opacity: disabled ? 0.55 : 1 },
        ]}
      >
        {selected?.color ? <View style={[styles.colorDot, { backgroundColor: selected.color, borderColor: theme.borderStrong }]} /> : null}
        <Text style={[styles.selectText, { color: selected ? theme.text : theme.textTertiary }]} numberOfLines={1}>
          {selected?.label ?? placeholder ?? t('common.select')}
        </Text>
        <Ionicons name="chevron-down" size={18} color={theme.textSecondary} />
      </PressableScale>
      {error ? <Text style={[styles.helper, { color: theme.danger }]}>{error}</Text> : null}
      {!error && hint ? <Text style={[styles.helper, { color: theme.textTertiary }]}>{hint}</Text> : null}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={[styles.modalRoot, { backgroundColor: theme.overlay }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel={t('common.close')} />
          <SafeAreaView edges={['top', 'bottom']} style={styles.modalSafe}>
            <GlassSurface elevated radius={radius.xl} style={styles.sheet} contentStyle={styles.sheetContent}>
              <View style={styles.sheetHeader}>
                <Text style={[styles.sheetTitle, { color: theme.text }]} numberOfLines={2}>
                  {label ?? t('common.select')}
                </Text>
                <GlassIconButton icon="close" onPress={() => setOpen(false)} accessibilityLabel={t('common.close')} size={36} iconSize={18} />
              </View>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetList}>
                {options.map((option) => {
                  const active = option.value === value;
                  return (
                    <PressableScale
                      key={option.value}
                      onPress={() => {
                        onChange(option.value);
                        setOpen(false);
                      }}
                      accessibilityState={{ selected: active }}
                      style={[styles.optionRow, { backgroundColor: active ? theme.primarySoft : 'transparent' }]}
                    >
                      {option.color ? <View style={[styles.colorDot, { backgroundColor: option.color, borderColor: theme.borderStrong }]} /> : null}
                      {option.icon ? <Ionicons name={option.icon} size={19} color={active ? theme.primary : theme.textSecondary} /> : null}
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.optionLabel, { color: theme.text }]}>{option.label}</Text>
                        {option.subtitle ? <Text style={[styles.optionSubtitle, { color: theme.textSecondary }]}>{option.subtitle}</Text> : null}
                      </View>
                      {active ? <Ionicons name="checkmark-circle" size={21} color={theme.primary} /> : null}
                    </PressableScale>
                  );
                })}
              </ScrollView>
            </GlassSurface>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}

export function SegmentedControl<T extends string>({ options, value, onChange, style }: SegmentedControlProps<T>) {
  const { theme } = useApp();
  return (
    <View style={[styles.segmentWrap, { backgroundColor: theme.chip, borderColor: theme.glassBorder }, style]}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <PressableScale
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && { backgroundColor: theme.chipActive }]}
          >
            {option.icon ? <Ionicons name={option.icon} size={15} color={active ? theme.onChipActive : theme.textSecondary} /> : null}
            <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: active ? theme.onChipActive : theme.textSecondary }} numberOfLines={1}>
              {option.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

interface StepperProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}

export function Stepper({ label, value, onChange, min = 0, max = 99, step = 1, suffix }: StepperProps) {
  const { theme } = useApp();
  const clampValue = (next: number) => Math.min(max, Math.max(min, next));
  return (
    <View style={[styles.stepper, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
      <Text style={[styles.stepperLabel, { color: theme.text }]} numberOfLines={1}>
        {label}
        {suffix ? <Text style={{ color: theme.textTertiary }}> · {suffix}</Text> : null}
      </Text>
      <View style={styles.stepperControls}>
        <PressableScale
          onPress={() => onChange(clampValue(value - step))}
          disabled={value <= min}
          accessibilityLabel={`${label} −`}
          style={[styles.stepButton, { backgroundColor: theme.surfaceStrong }]}
        >
          <Ionicons name="remove" size={18} color={theme.text} />
        </PressableScale>
        <Text style={[styles.stepValue, { color: theme.text }]}>{value}</Text>
        <PressableScale
          onPress={() => onChange(clampValue(value + step))}
          disabled={value >= max}
          accessibilityLabel={`${label} +`}
          style={[styles.stepButton, { backgroundColor: theme.surfaceStrong }]}
        >
          <Ionicons name="add" size={18} color={theme.text} />
        </PressableScale>
      </View>
    </View>
  );
}

export function ToggleRow({ label, description, value, onValueChange }: { label: string; description?: string; value: boolean; onValueChange: (value: boolean) => void }) {
  const { theme } = useApp();
  return (
    <View style={[styles.toggleRow, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.toggleLabel, { color: theme.text }]}>{label}</Text>
        {description ? <Text style={[styles.toggleDesc, { color: theme.textSecondary }]}>{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: theme.borderStrong, true: theme.primary }}
        thumbColor={Platform.OS === 'android' ? theme.onPrimary : undefined}
      />
    </View>
  );
}

export function LocalizedField({
  label,
  value,
  onChange,
  multiline = false,
  placeholder,
  required = false,
}: {
  label: string;
  value: LocalizedText;
  onChange: (value: LocalizedText) => void;
  multiline?: boolean;
  placeholder?: string;
  required?: boolean;
}) {
  const { language } = useApp();
  const langs: (keyof LocalizedText)[] = ['ru', 'tj', 'en'];
  return (
    <View style={styles.localizedWrap}>
      <Text style={styles.localizedTitle}>{label}</Text>
      {langs.map((lang) => (
        <TextField
          key={lang}
          label={lang === language ? `${label} · ${lang.toUpperCase()}` : lang.toUpperCase()}
          value={value[lang] ?? ''}
          onChangeText={(text) => onChange({ ...value, [lang]: text })}
          placeholder={placeholder}
          multiline={multiline}
          required={required && lang === 'ru'}
        />
      ))}
    </View>
  );
}

export function FormSection({ title, subtitle, children, style }: { title?: string; subtitle?: string; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { theme } = useApp();
  return (
    <View style={[styles.formSection, style]}>
      {title ? (
        <View style={{ gap: 3, marginBottom: spacing.xs }}>
          <Text style={[styles.formSectionTitle, { color: theme.text }]}>{title}</Text>
          {subtitle ? <Text style={[styles.formSectionSubtitle, { color: theme.textSecondary }]}>{subtitle}</Text> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function FormRow({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.formRow, style]}>{children}</View>;
}

export function ColorSwatch({ color, size = 22 }: { color: string; size?: number }) {
  const { theme } = useApp();
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, borderWidth: 1, borderColor: theme.borderStrong }} />;
}

const styles = StyleSheet.create({
  fieldWrap: {
    gap: 6,
    flex: 1,
  },
  fieldLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    lineHeight: 17,
  },
  input: {
    borderRadius: radius.md,
    paddingHorizontal: 15,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  helper: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  select: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  selectText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 15,
  },
  colorDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'center',
  },
  modalSafe: {
    flex: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
    justifyContent: 'center',
  },
  sheet: {
    maxHeight: '82%',
  },
  sheetContent: {
    padding: 14,
    gap: spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: 6,
    paddingTop: 4,
    paddingBottom: spacing.xs,
  },
  sheetTitle: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 17,
    letterSpacing: -0.2,
  },
  sheetList: {
    gap: 4,
    paddingBottom: spacing.sm,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: radius.md,
  },
  optionLabel: {
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 20,
  },
  optionSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 2,
  },
  segmentWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    gap: 2,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingVertical: 9,
    paddingLeft: 14,
    paddingRight: 8,
    minHeight: 54,
  },
  stepperLabel: {
    fontFamily: fonts.medium,
    fontSize: 14,
    flex: 1,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    minWidth: 22,
    textAlign: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  toggleLabel: {
    fontFamily: fonts.medium,
    fontSize: 14.5,
  },
  toggleDesc: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  localizedWrap: {
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  localizedTitle: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
    color: '#8A847A',
  },
  formSection: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  formSectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 19,
    letterSpacing: -0.4,
  },
  formSectionSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  formRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
});
