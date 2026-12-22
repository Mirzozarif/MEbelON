import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AmbientBackground } from '@/components/ui/Layout';
import { GlassButton, GlassSurface, PressableScale, type IconName } from '@/components/ui/Glass';
import { Photo } from '@/components/ui/Media';
import { useApp } from '@/context/AppContext';
import { fonts, radius, spacing } from '@/theme';
import { LANGUAGES } from '@/types';

const FEATURES: { icon: IconName; titleKey: 'onboarding.f1Title' | 'onboarding.f2Title' | 'onboarding.f3Title'; textKey: 'onboarding.f1Text' | 'onboarding.f2Text' | 'onboarding.f3Text' }[] = [
  { icon: 'home-outline', titleKey: 'onboarding.f1Title', textKey: 'onboarding.f1Text' },
  { icon: 'options-outline', titleKey: 'onboarding.f2Title', textKey: 'onboarding.f2Text' },
  { icon: 'shield-checkmark-outline', titleKey: 'onboarding.f3Title', textKey: 'onboarding.f3Text' },
];

export default function OnboardingScreen() {
  const { theme, t, language, setLanguage, completeOnboarding, data, isDark } = useApp();
  const bannerImage = data.banners[0]?.imageUrl;

  const start = async () => {
    await completeOnboarding();
    router.replace('/home');
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <AmbientBackground />
      {bannerImage ? (
        <View style={StyleSheet.absoluteFill}>
          <Photo uri={bannerImage} style={StyleSheet.absoluteFill} transition={0} />
          <LinearGradient
            colors={isDark ? ['rgba(10,9,8,0.72)', 'rgba(10,9,8,0.82)', 'rgba(10,9,8,0.96)'] : ['rgba(20,15,11,0.34)', 'rgba(20,15,11,0.42)', 'rgba(20,15,11,0.62)']}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : null}
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.brandRow}>
            <GlassSurface radius={18} contentStyle={styles.brandMark}>
              <Text style={[styles.brandLetter, { color: theme.text }]}>M</Text>
            </GlassSurface>
            <View>
              <Text style={[styles.brandName, { color: '#FFFFFF' }]}>MEbelON</Text>
              <Text style={styles.brandSub}>NOVA MEBEL · {t('onboarding.kicker')}</Text>
            </View>
          </View>

          <View style={styles.spacer} />

          <GlassSurface radius={32} elevated contentStyle={styles.card}>
            <Text style={[styles.kicker, { color: theme.primary }]}>{t('onboarding.kicker').toUpperCase()}</Text>
            <Text style={[styles.title, { color: theme.text }]}>{t('onboarding.title')}</Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{t('onboarding.subtitle')}</Text>

            <View style={styles.features}>
              {FEATURES.map((feature) => (
                <View key={feature.titleKey} style={styles.featureRow}>
                  <View style={[styles.featureIcon, { backgroundColor: theme.primarySoft }]}>
                    <Ionicons name={feature.icon} size={19} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.featureTitle, { color: theme.text }]}>{t(feature.titleKey)}</Text>
                    <Text style={[styles.featureText, { color: theme.textSecondary }]}>{t(feature.textKey)}</Text>
                  </View>
                </View>
              ))}
            </View>

            <View style={[styles.divider, { backgroundColor: theme.divider }]} />

            <Text style={[styles.languageLabel, { color: theme.textSecondary }]}>{t('onboarding.chooseLanguage')}</Text>
            <View style={styles.languages}>
              {LANGUAGES.map((item) => {
                const active = item.code === language;
                return (
                  <PressableScale
                    key={item.code}
                    onPress={() => setLanguage(item.code)}
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={item.nativeLabel}
                    style={[
                      styles.languageButton,
                      {
                        backgroundColor: active ? theme.chipActive : theme.chip,
                        borderColor: active ? theme.chipActive : theme.glassBorder,
                      },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.languageNative, { color: active ? theme.onChipActive : theme.text }]}>{item.nativeLabel}</Text>
                      <Text style={[styles.languageCode, { color: active ? theme.onChipActive : theme.textTertiary }]}>{item.code.toUpperCase()}</Text>
                    </View>
                    {active ? <Ionicons name="checkmark-circle" size={22} color={theme.onChipActive} /> : <View style={[styles.radio, { borderColor: theme.textTertiary }]} />}
                  </PressableScale>
                );
              })}
            </View>

            <GlassButton label={t('onboarding.start')} onPress={start} icon="arrow-forward" size="lg" fullWidth style={{ marginTop: spacing.sm }} />
          </GlassSurface>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 20,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLetter: {
    fontFamily: fonts.extrabold,
    fontSize: 21,
    letterSpacing: -0.6,
  },
  brandName: {
    fontFamily: fonts.bold,
    fontSize: 17,
    letterSpacing: -0.3,
  },
  brandSub: {
    fontFamily: fonts.medium,
    fontSize: 10,
    letterSpacing: 0.4,
    color: 'rgba(255,255,255,0.76)',
    marginTop: 1,
  },
  spacer: {
    flex: 1,
    minHeight: 52,
  },
  card: {
    padding: 24,
    gap: 12,
  },
  kicker: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1.3,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 33,
    lineHeight: 38,
    letterSpacing: -1.1,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  features: {
    gap: 13,
    marginTop: 8,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  featureIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: {
    fontFamily: fonts.semibold,
    fontSize: 14.5,
    lineHeight: 20,
  },
  featureText: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4,
  },
  languageLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
  },
  languages: {
    gap: 8,
  },
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  languageNative: {
    fontFamily: fonts.semibold,
    fontSize: 15,
  },
  languageCode: {
    fontFamily: fonts.medium,
    fontSize: 10.5,
    letterSpacing: 0.7,
    marginTop: 1,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
  },
});
