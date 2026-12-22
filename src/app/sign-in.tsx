import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassButton, GlassSurface, PressableScale, type IconName } from '@/components/ui/Glass';
import { TextField } from '@/components/ui/Form';
import { InlineNotice, PageHeader, Screen } from '@/components/ui/Layout';
import { authErrorKey, useApp } from '@/context/AppContext';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/data/repository';
import { fonts, radius, spacing } from '@/theme';

const DEMO_ICONS: Record<(typeof DEMO_ACCOUNTS)[number]['role'], IconName> = {
  admin: 'shield-checkmark-outline',
  master: 'hammer-outline',
  customer: 'person-outline',
};

export default function SignInScreen() {
  const { t, theme, mode, signIn, signUp, language } = useApp();
  const params = useLocalSearchParams<{ next?: string }>();
  const nextParam = Array.isArray(params.next) ? params.next[0] : params.next;
  const nextPath = nextParam && nextParam.startsWith('/') ? nextParam : '/home';

  const [isSignUp, setIsSignUp] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const finish = () => {
    router.replace(nextPath as never);
  };

  const submit = async () => {
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t('auth.errorInvalid'));
      return;
    }
    if (password.length < 6) {
      setError(t('auth.errorWeakPassword'));
      return;
    }
    if (isSignUp && !fullName.trim()) {
      setError(t('common.requiredFields'));
      return;
    }
    setBusy('form');
    try {
      if (isSignUp) await signUp({ email, password, fullName, phone });
      else await signIn(email, password);
      finish();
    } catch (caught) {
      setError(t(authErrorKey(caught)));
    } finally {
      setBusy(null);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setError(null);
    setBusy(demoEmail);
    try {
      await signIn(demoEmail, DEMO_PASSWORD);
      finish();
    } catch (caught) {
      setError(t(authErrorKey(caught)));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={28}>
      <PageHeader title={isSignUp ? t('auth.signUp') : t('auth.signIn')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />

      <View style={styles.hero}>
        <GlassSurface radius={22} contentStyle={styles.heroMark}>
          <Ionicons name="home-outline" size={25} color={theme.primary} />
        </GlassSurface>
        <Text style={[styles.title, { color: theme.text }]}>{isSignUp ? t('auth.titleSignUp') : t('auth.titleSignIn')}</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{isSignUp ? t('auth.subtitleSignUp') : t('auth.subtitleSignIn')}</Text>
      </View>

      <GlassSurface contentStyle={styles.formCard}>
        {isSignUp ? (
          <>
            <TextField
              label={t('auth.fullName')}
              value={fullName}
              onChangeText={setFullName}
              placeholder={t('auth.namePlaceholder')}
              autoCapitalize="words"
              autoComplete="name"
              required
            />
            <TextField
              label={t('auth.phone')}
              value={phone}
              onChangeText={setPhone}
              placeholder={t('auth.phonePlaceholder')}
              keyboardType="phone-pad"
              autoComplete="tel"
            />
          </>
        ) : null}
        <TextField
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          placeholder={t('auth.emailPlaceholder')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          required
        />
        <TextField
          label={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          placeholder={t('auth.passwordPlaceholder')}
          secureTextEntry
          autoCapitalize="none"
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          textContentType={isSignUp ? 'newPassword' : 'password'}
          hint={isSignUp ? t('auth.passwordHint') : undefined}
          required
          onSubmitEditing={submit}
        />

        {error ? <InlineNotice icon="alert-circle-outline" text={error} tone="error" /> : null}

        <GlassButton
          label={busy === 'form' ? (isSignUp ? t('auth.creating') : t('auth.signingIn')) : isSignUp ? t('auth.signUp') : t('auth.signIn')}
          onPress={submit}
          loading={busy === 'form'}
          disabled={Boolean(busy)}
          fullWidth
          size="lg"
        />
        {isSignUp ? <Text style={[styles.terms, { color: theme.textTertiary }]}>{t('auth.terms')}</Text> : null}

        <PressableScale onPress={() => { setIsSignUp(!isSignUp); setError(null); }} style={styles.switchRow} accessibilityLabel={isSignUp ? t('auth.haveAccount') : t('auth.noAccount')}>
          <Text style={[styles.switchText, { color: theme.textSecondary }]}>{isSignUp ? t('auth.haveAccount') : t('auth.noAccount')}</Text>
          <Text style={[styles.switchLink, { color: theme.primary }]}>{isSignUp ? t('auth.signIn') : t('auth.signUp')}</Text>
        </PressableScale>
      </GlassSurface>

      {mode === 'demo' ? (
        <GlassSurface style={{ marginTop: spacing.lg }} contentStyle={styles.demoCard}>
          <View style={styles.demoHeader}>
            <View style={styles.demoTitleRow}>
              <Ionicons name="flask-outline" size={17} color={theme.secondary} />
              <Text style={[styles.demoTitle, { color: theme.text }]}>{t('auth.quickDemo')}</Text>
            </View>
            <View style={[styles.demoBadge, { backgroundColor: theme.secondarySoft }]}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 10, color: theme.secondary, letterSpacing: 0.4 }}>{t('common.demoMode').toUpperCase()}</Text>
            </View>
          </View>
          <Text style={[styles.demoHint, { color: theme.textSecondary }]}>{t('auth.demoHint')}</Text>
          <View style={{ gap: 8 }}>
            {DEMO_ACCOUNTS.map((account) => (
              <PressableScale
                key={account.email}
                onPress={() => quickLogin(account.email)}
                disabled={Boolean(busy)}
                accessibilityLabel={`${t(account.labelKey)} — ${account.email}`}
                style={[styles.demoRow, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}
              >
                <View style={[styles.demoIcon, { backgroundColor: theme.primarySoft }]}>
                  <Ionicons name={DEMO_ICONS[account.role]} size={18} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.demoRole, { color: theme.text }]}>{t(account.labelKey)}</Text>
                  <Text style={[styles.demoEmail, { color: theme.textSecondary }]}>{account.email}</Text>
                </View>
                <Ionicons name={busy === account.email ? 'hourglass-outline' : 'arrow-forward-circle-outline'} size={24} color={theme.primary} />
              </PressableScale>
            ))}
          </View>
        </GlassSurface>
      ) : null}

      <Text style={[styles.footer, { color: theme.textTertiary }]}>{t('app.brand')} · {language.toUpperCase()} · {t('app.name')}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.xl,
    paddingHorizontal: 12,
  },
  heroMark: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
    maxWidth: 380,
  },
  formCard: {
    padding: 18,
    gap: 14,
  },
  terms: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  switchText: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
  },
  switchLink: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
  },
  demoCard: {
    padding: 16,
    gap: 10,
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  demoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  demoTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
  },
  demoBadge: {
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
  },
  demoHint: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  demoIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoRole: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
  },
  demoEmail: {
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 1,
  },
  footer: {
    fontFamily: fonts.medium,
    fontSize: 11,
    letterSpacing: 0.5,
    textAlign: 'center',
    marginTop: spacing.xl,
  },
});
