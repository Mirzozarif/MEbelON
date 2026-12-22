import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SegmentedControl, TextField } from '@/components/ui/Form';
import { Badge, GlassButton, GlassSurface, PressableScale, type IconName } from '@/components/ui/Glass';
import { InlineNotice, LargeTitle, Screen } from '@/components/ui/Layout';
import { Avatar } from '@/components/ui/Media';
import { ConfirmModal, DialogShell } from '@/components/ui/Modal';
import { useApp } from '@/context/AppContext';
import { roleKey } from '@/i18n';
import { fonts, spacing } from '@/theme';
import { LANGUAGES, type Language, type ThemeMode } from '@/types';
import { pickImageFromLibrary } from '@/utils/pickImage';

interface LinkRowProps {
  icon: IconName;
  label: string;
  subtitle?: string;
  onPress: () => void;
  right?: React.ReactNode;
  last?: boolean;
}

function LinkRow({ icon, label, subtitle, onPress, right, last = false }: LinkRowProps) {
  const { theme } = useApp();
  return (
    <PressableScale onPress={onPress} accessibilityLabel={label} style={styles.linkPress}>
      <View style={[styles.linkRow, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.divider }]}>
        <View style={[styles.linkIcon, { backgroundColor: theme.primarySoft }]}>
          <Ionicons name={icon} size={18} color={theme.primary} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={[styles.linkLabel, { color: theme.text }]}>{label}</Text>
          {subtitle ? <Text style={[styles.linkSubtitle, { color: theme.textSecondary }]}>{subtitle}</Text> : null}
        </View>
        {right}
        <Ionicons name="chevron-forward" size={17} color={theme.textTertiary} />
      </View>
    </PressableScale>
  );
}

export default function ProfileScreen() {
  const {
    theme,
    t,
    mode,
    user,
    isAdmin,
    data,
    language,
    setLanguage,
    themeMode,
    setThemeMode,
    repo,
    updateProfile,
    signOut,
    notify,
  } = useApp();

  const [editOpen, setEditOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const unread = data.notifications.filter((item) => !item.isRead).length;
  const ordersCount = data.orders.length;
  const favoritesCount = data.favorites.length;

  const openEdit = () => {
    if (!user) return;
    setFullName(user.fullName);
    setPhone(user.phone);
    setAddress(user.address);
    setAvatarUrl(user.avatarUrl);
    setError(null);
    setEditOpen(true);
  };

  const pickAvatar = async () => {
    if (!repo) return;
    setAvatarBusy(true);
    try {
      const file = await pickImageFromLibrary(0.5);
      if (!file) return;
      const uploaded = await repo.uploadImage('avatars', file);
      setAvatarUrl(uploaded.url);
    } catch {
      notify(t('common.photoError'), 'error');
    } finally {
      setAvatarBusy(false);
    }
  };

  const saveProfile = async () => {
    if (!fullName.trim()) {
      setError(t('common.requiredFields'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateProfile({ fullName: fullName.trim(), phone: phone.trim(), address: address.trim(), avatarUrl });
      setEditOpen(false);
      notify(t('profile.saved'));
    } catch {
      setError(t('common.errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  const confirmSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      setSignOutOpen(false);
      notify(t('auth.signOut'));
      router.replace('/home');
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setSigningOut(false);
    }
  };

  const languageOptions = LANGUAGES.map((item) => ({ value: item.code, label: item.nativeLabel }));
  const themeOptions: { value: ThemeMode; label: string; icon: IconName }[] = [
    { value: 'system', label: t('theme.system'), icon: 'phone-portrait-outline' },
    { value: 'light', label: t('theme.light'), icon: 'sunny-outline' },
    { value: 'dark', label: t('theme.dark'), icon: 'moon-outline' },
  ];

  return (
    <Screen bottomPadding={28}>
      <LargeTitle title={t('profile.title')} subtitle={user ? user.email : t('profile.guestText')} />

      {mode === 'demo' ? <InlineNotice icon="flask-outline" text={t('profile.demoNote')} /> : null}

      {/* Account */}
      {user ? (
        <GlassSurface style={styles.card} elevated contentStyle={styles.accountCard}>
          <View style={styles.accountTop}>
            <View>
              <Avatar uri={avatarUrl || user.avatarUrl} name={user.fullName || user.email} size={64} />
              <PressableScale
                onPress={openEdit}
                accessibilityLabel={t('profile.editProfile')}
                style={[styles.avatarEdit, { backgroundColor: theme.primary, borderColor: theme.surfaceSolid }]}
              >
                <Ionicons name="camera-outline" size={14} color={theme.onPrimary} />
              </PressableScale>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.name, { color: theme.text }]}>{user.fullName || user.email}</Text>
              <Text style={[styles.email, { color: theme.textSecondary }]}>{user.email}</Text>
              <Badge label={t(roleKey(user.role))} tone={user.role === 'admin' ? 'primary' : user.role === 'master' ? 'info' : 'secondary'} icon="shield-checkmark-outline" />
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={[styles.statBox, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
              <Text style={[styles.statValue, { color: theme.text }]}>{ordersCount}</Text>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>{t('profile.ordersCount')}</Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
              <Text style={[styles.statValue, { color: theme.text }]}>{favoritesCount}</Text>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>{t('profile.favoritesCount')}</Text>
            </View>
          </View>

          <GlassButton label={t('profile.editProfile')} icon="create-outline" variant="glass" onPress={openEdit} fullWidth />
        </GlassSurface>
      ) : (
        <GlassSurface style={styles.card} elevated contentStyle={styles.guestCard}>
          <View style={[styles.guestIcon, { backgroundColor: theme.primarySoft }]}>
            <Ionicons name="person-circle-outline" size={34} color={theme.primary} />
          </View>
          <Text style={[styles.guestTitle, { color: theme.text }]}>{t('profile.guestTitle')}</Text>
          <Text style={[styles.guestText, { color: theme.textSecondary }]}>{t('profile.guestText')}</Text>
          <GlassButton
            label={t('auth.signIn')}
            icon="log-in-outline"
            onPress={() => router.push({ pathname: '/sign-in', params: { next: '/profile' } })}
            fullWidth
          />
        </GlassSurface>
      )}

      {/* Settings */}
      <Text style={[styles.groupTitle, { color: theme.textTertiary }]}>{t('profile.settings').toUpperCase()}</Text>
      <GlassSurface contentStyle={styles.settingsCard}>
        <View style={{ gap: 8 }}>
          <Text style={[styles.settingLabel, { color: theme.text }]}>{t('profile.language')}</Text>
          <SegmentedControl<Language> options={languageOptions} value={language} onChange={(value) => { void setLanguage(value); }} />
        </View>
        <View style={{ gap: 8 }}>
          <Text style={[styles.settingLabel, { color: theme.text }]}>{t('profile.appearance')}</Text>
          <SegmentedControl<ThemeMode> options={themeOptions} value={themeMode} onChange={(value) => { void setThemeMode(value); }} />
        </View>
      </GlassSurface>

      {/* More */}
      <Text style={[styles.groupTitle, { color: theme.textTertiary }]}>{t('profile.more').toUpperCase()}</Text>
      <GlassSurface contentStyle={styles.linksCard}>
        {user ? (
          <LinkRow
            icon="notifications-outline"
            label={t('profile.notifications')}
            onPress={() => router.push('/notifications')}
            right={
              unread > 0 ? (
                <View style={[styles.countBadge, { backgroundColor: theme.primary }]}>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 11, color: theme.onPrimary }}>{unread}</Text>
                </View>
              ) : undefined
            }
          />
        ) : null}
        <LinkRow icon="heart-outline" label={t('profile.favorites')} onPress={() => router.push('/favorites')} />
        <LinkRow icon="people-outline" label={t('profile.masters')} onPress={() => router.push('/masters')} />
        <LinkRow icon="images-outline" label={t('profile.portfolio')} onPress={() => router.push('/portfolio')} last={!isAdmin} />
        {isAdmin ? (
          <LinkRow
            icon="settings-outline"
            label={t('profile.adminPanel')}
            subtitle={t('profile.adminPanelSub')}
            onPress={() => router.push('/admin')}
            last
          />
        ) : null}
      </GlassSurface>

      {isAdmin ? <InlineNotice icon="shield-checkmark-outline" text={t('profile.securityNote')} /> : null}

      {user ? (
        <GlassButton label={t('auth.signOut')} icon="log-out-outline" variant="glass" onPress={() => setSignOutOpen(true)} fullWidth style={{ marginTop: spacing.xl }} />
      ) : null}

      <Text style={[styles.footer, { color: theme.textTertiary }]}>
        {t('app.name')} · {t('common.version')} · {language.toUpperCase()}
      </Text>

      {/* Edit profile modal */}
      <DialogShell visible={editOpen} title={t('profile.editProfile')} onClose={() => !saving && setEditOpen(false)}>
        <View style={styles.avatarRow}>
          <Avatar uri={avatarUrl || user?.avatarUrl} name={fullName || user?.email || ''} size={72} />
          <GlassButton
            label={avatarBusy ? t('common.uploading') : t('common.addPhoto')}
            icon="camera-outline"
            variant="glass"
            size="sm"
            onPress={pickAvatar}
            loading={avatarBusy}
            disabled={avatarBusy || saving}
          />
        </View>
        <TextField label={t('auth.fullName')} value={fullName} onChangeText={setFullName} placeholder={t('auth.namePlaceholder')} autoCapitalize="words" required />
        <TextField label={t('auth.phone')} value={phone} onChangeText={setPhone} placeholder={t('auth.phonePlaceholder')} keyboardType="phone-pad" />
        <TextField label={t('auth.address')} value={address} onChangeText={setAddress} placeholder={t('auth.addressPlaceholder')} />
        {error ? <InlineNotice icon="alert-circle-outline" text={error} tone="error" /> : null}
        <View style={styles.dialogActions}>
          <GlassButton label={t('common.cancel')} variant="glass" onPress={() => setEditOpen(false)} disabled={saving} style={{ flex: 1 }} />
          <GlassButton label={t('profile.saveProfile')} onPress={saveProfile} loading={saving} disabled={saving || avatarBusy} style={{ flex: 1 }} />
        </View>
      </DialogShell>

      <ConfirmModal
        visible={signOutOpen}
        title={t('auth.signOutConfirm')}
        confirmLabel={t('auth.signOut')}
        destructive
        busy={signingOut}
        onCancel={() => setSignOutOpen(false)}
        onConfirm={confirmSignOut}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.md,
  },
  accountCard: {
    padding: 18,
    gap: 14,
  },
  accountTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarEdit: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.4,
  },
  email: {
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 2,
  },
  statValue: {
    fontFamily: fonts.bold,
    fontSize: 21,
    letterSpacing: -0.4,
  },
  statLabel: {
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  guestCard: {
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  guestIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTitle: {
    fontFamily: fonts.bold,
    fontSize: 20,
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  guestText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 4,
  },
  groupTitle: {
    fontFamily: fonts.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    marginTop: spacing.xxl,
    marginBottom: spacing.sm,
    marginLeft: 4,
  },
  settingsCard: {
    padding: 16,
    gap: 14,
  },
  settingLabel: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
  },
  linksCard: {
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  linkPress: {
    width: '100%',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  linkIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkLabel: {
    fontFamily: fonts.semibold,
    fontSize: 14.5,
  },
  linkSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  countBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    fontFamily: fonts.medium,
    fontSize: 11,
    letterSpacing: 0.5,
    textAlign: 'center',
    marginTop: spacing.xxl,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.xs,
  },
});
