import {
  NotoSans_400Regular,
  NotoSans_500Medium,
  NotoSans_600SemiBold,
  NotoSans_700Bold,
  NotoSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/noto-sans';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AmbientBackground, InlineNotice, LoadingView, Screen, ToastHost } from '@/components/ui/Layout';
import { GlassButton, GlassSurface } from '@/components/ui/Glass';
import { AppProvider, useApp } from '@/context/AppContext';
import { translate } from '@/i18n';
import { fonts, spacing } from '@/theme';

function ConfigMissingView() {
  const { theme, t } = useApp();
  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} contentContainerStyle={{ paddingTop: 36 }}>
      <GlassSurface contentStyle={styles.configCard}>
        <View style={[styles.configIcon, { backgroundColor: theme.primarySoft }]}>
          <Text style={{ fontFamily: fonts.extrabold, fontSize: 28, color: theme.primary }}>M</Text>
        </View>
        <Text style={[styles.configTitle, { color: theme.text }]}>{t('config.missingTitle')}</Text>
        <Text style={[styles.configText, { color: theme.textSecondary }]}>{t('config.missingText')}</Text>
        {(['config.missingStep1', 'config.missingStep2', 'config.missingStep3'] as const).map((key, index) => (
          <View key={key} style={styles.stepRow}>
            <View style={[styles.stepNumber, { backgroundColor: theme.chipActive }]}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 12, color: theme.onChipActive }}>{index + 1}</Text>
            </View>
            <Text style={[styles.stepText, { color: theme.text }]}>{t(key)}</Text>
          </View>
        ))}
        <InlineNotice icon="document-text-outline" text={t('config.missingDocs')} />
      </GlassSurface>
    </Screen>
  );
}

function RootNavigator() {
  const { ready, mode, theme, isDark, t } = useApp();
  if (!ready) return <LoadingView label={t('common.loading')} />;
  if (mode === 'unconfigured') {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <AmbientBackground />
        <ConfigMissingView />
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </View>
    );
  }
  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.background },
          animation: 'default',
        }}
      >
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="sign-in" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="product/[id]" />
        <Stack.Screen name="builder" />
        <Stack.Screen name="order/[id]" />
        <Stack.Screen name="masters" />
        <Stack.Screen name="portfolio" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="favorites" />
        <Stack.Screen name="admin/index" />
        <Stack.Screen name="admin/products" />
        <Stack.Screen name="admin/product-edit" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="admin/categories" />
        <Stack.Screen name="admin/materials" />
        <Stack.Screen name="admin/team" />
        <Stack.Screen name="admin/settings" />
      </Stack>
      <ToastHost />
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    NotoSans_400Regular,
    NotoSans_500Medium,
    NotoSans_600SemiBold,
    NotoSans_700Bold,
    NotoSans_800ExtraBold,
  });

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

/** Route-level error UI: never leaves the user on a blank screen. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, backgroundColor: '#F3EFE7' }}>
      <AmbientBackground />
      <SafeAreaProvider>
        <ScrollView contentContainerStyle={styles.errorContent}>
          <GlassSurface contentStyle={styles.configCard}>
            <Text style={[styles.configTitle, { color: '#1A1815' }]}>{translate('ru', 'error.boundaryTitle')}</Text>
            <Text style={[styles.configText, { color: '#6E675D' }]}>{translate('ru', 'error.boundaryText')}</Text>
            <GlassButton label={translate('ru', 'common.retry')} onPress={() => retry()} />
          </GlassSurface>
        </ScrollView>
      </SafeAreaProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  configCard: {
    padding: 26,
    gap: spacing.lg,
    marginTop: 24,
  },
  configIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  configTitle: {
    fontFamily: fonts.bold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.6,
  },
  configText: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 21,
  },
  errorContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
});
