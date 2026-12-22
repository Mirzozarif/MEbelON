import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AdminGuard } from '@/components/domain/AdminGuard';
import { LocalizedField, SegmentedControl, TextField, ToggleRow } from '@/components/ui/Form';
import { Badge, GlassButton, GlassIconButton, GlassSurface } from '@/components/ui/Glass';
import { EmptyState, InlineNotice, PageHeader, Screen } from '@/components/ui/Layout';
import { Photo } from '@/components/ui/Media';
import { ConfirmModal, DialogShell } from '@/components/ui/Modal';
import { useApp } from '@/context/AppContext';
import { RepoError } from '@/data/repository';
import { fonts, spacing } from '@/theme';
import type { Banner, BusinessSettings, LocalizedText } from '@/types';
import { newId } from '@/utils/id';
import { pickImageFromLibrary } from '@/utils/pickImage';
import { localize } from '@/utils/text';

type Tab = 'business' | 'banners' | 'offer';

const emptyText = (): LocalizedText => ({ ru: '', tj: '', en: '' });

export default function AdminSettingsScreen() {
  const { theme, t, language, data, repo, refresh, notify } = useApp();
  const [tab, setTab] = useState<Tab>('business');

  // ------------------------------------------------------------ Business settings
  const settings = data.settings;
  const [brand, setBrand] = useState(settings.brandName);
  const [city, setCity] = useState(settings.city);
  const [country, setCountry] = useState(settings.country);
  const [landmark, setLandmark] = useState<LocalizedText>(settings.landmark);
  const [address, setAddress] = useState<LocalizedText>(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp);
  const [telegram, setTelegram] = useState(settings.telegram);
  const [instagram, setInstagram] = useState(settings.instagram);
  const [email, setEmail] = useState(settings.email);
  const [workingHours, setWorkingHours] = useState<LocalizedText>(settings.workingHours);
  const [about, setAbout] = useState<LocalizedText>(settings.about);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const saveSettings = async () => {
    if (!repo) return;
    setSettingsError(null);
    if (!brand.trim() || !city.trim() || !phone.trim()) {
      setSettingsError(t('common.requiredFields'));
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setSettingsError(t('common.errorGeneric'));
      return;
    }
    const next: BusinessSettings = {
      brandName: brand.trim(),
      city: city.trim(),
      country: country.trim(),
      landmark,
      address,
      currency: 'TJS',
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      telegram: telegram.trim(),
      instagram: instagram.trim(),
      email: email.trim(),
      workingHours,
      about,
    };
    setSavingSettings(true);
    try {
      await repo.saveBusinessSettings(next);
      await refresh();
      notify(t('settings.saved'));
    } catch (caught) {
      if (caught instanceof RepoError && caught.code === 'not_authorized') setSettingsError(t('admin.notAuthorized'));
      else setSettingsError(t('common.errorGeneric'));
    } finally {
      setSavingSettings(false);
    }
  };

  // ------------------------------------------------------------ Banners
  const banners = useMemo(() => [...data.banners].sort((a, b) => a.sortOrder - b.sortOrder), [data.banners]);
  const [bannerOpen, setBannerOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [bnTitle, setBnTitle] = useState<LocalizedText>(emptyText());
  const [bnSubtitle, setBnSubtitle] = useState<LocalizedText>(emptyText());
  const [bnImage, setBnImage] = useState('');
  const [bnButton, setBnButton] = useState<LocalizedText>(emptyText());
  const [bnTarget, setBnTarget] = useState('/catalog');
  const [bnSort, setBnSort] = useState('0');
  const [bnActive, setBnActive] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [savingBanner, setSavingBanner] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteBannerTarget, setDeleteBannerTarget] = useState<Banner | null>(null);
  const [deletingBanner, setDeletingBanner] = useState(false);

  const openNewBanner = () => {
    setEditingBanner(null);
    setBnTitle(emptyText());
    setBnSubtitle(emptyText());
    setBnImage('');
    setBnButton(emptyText());
    setBnTarget('/catalog');
    setBnSort(String(banners.length > 0 ? Math.max(...banners.map((item) => item.sortOrder)) + 1 : 1));
    setBnActive(true);
    setBannerError(null);
    setBannerOpen(true);
  };

  const openEditBanner = (banner: Banner) => {
    setEditingBanner(banner);
    setBnTitle(banner.title);
    setBnSubtitle(banner.subtitle);
    setBnImage(banner.imageUrl);
    setBnButton(banner.ctaLabel);
    setBnTarget(banner.ctaTarget);
    setBnSort(String(banner.sortOrder));
    setBnActive(banner.isActive);
    setBannerError(null);
    setBannerOpen(true);
  };

  const pickBannerImage = async () => {
    if (!repo) return;
    setUploading(true);
    try {
      const file = await pickImageFromLibrary(0.55);
      if (!file) return;
      const uploaded = await repo.uploadImage('portfolio', file);
      setBnImage(uploaded.url);
    } catch {
      setBannerError(t('common.photoError'));
    } finally {
      setUploading(false);
    }
  };

  const saveBanner = async () => {
    if (!repo) return;
    setBannerError(null);
    if (!bnTitle.ru.trim() || !bnButton.ru.trim() || !bnTarget.trim() || !bnImage.trim()) {
      setBannerError(t('common.requiredFields'));
      return;
    }
    const target = bnTarget.trim();
    if (!target.startsWith('/') && !/^https?:\/\//i.test(target)) {
      setBannerError(t('settings.bannerTargetHint'));
      return;
    }
    const sort = Number(bnSort.replace(',', '.'));
    if (!Number.isFinite(sort) || sort < 0) {
      setBannerError(t('form.invalidNumber'));
      return;
    }
    const banner: Banner = {
      id: editingBanner?.id ?? newId(),
      title: bnTitle,
      subtitle: bnSubtitle,
      imageUrl: bnImage.trim(),
      ctaLabel: bnButton,
      ctaTarget: target,
      isActive: bnActive,
      sortOrder: Math.round(sort),
    };
    setSavingBanner(true);
    try {
      await repo.saveBanner(banner);
      await refresh();
      notify(t('settings.bannerSaved'));
      setBannerOpen(false);
    } catch (caught) {
      if (caught instanceof RepoError && caught.code === 'not_authorized') setBannerError(t('admin.notAuthorized'));
      else setBannerError(t('common.errorGeneric'));
    } finally {
      setSavingBanner(false);
    }
  };

  const confirmDeleteBanner = async () => {
    if (!deleteBannerTarget || !repo) return;
    setDeletingBanner(true);
    try {
      await repo.deleteBanner(deleteBannerTarget.id);
      await refresh();
      notify(t('common.deleted'));
      setDeleteBannerTarget(null);
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setDeletingBanner(false);
    }
  };

  // ------------------------------------------------------------ Broadcast offer
  const [offerTitle, setOfferTitle] = useState<LocalizedText>(emptyText());
  const [offerBody, setOfferBody] = useState<LocalizedText>(emptyText());
  const [offerError, setOfferError] = useState<string | null>(null);
  const [offerConfirm, setOfferConfirm] = useState(false);
  const [sendingOffer, setSendingOffer] = useState(false);

  const sendOffer = async () => {
    if (!repo) return;
    setSendingOffer(true);
    setOfferError(null);
    try {
      const count = await repo.broadcastOffer(offerTitle, offerBody);
      await refresh();
      setOfferConfirm(false);
      setOfferTitle(emptyText());
      setOfferBody(emptyText());
      notify(t('settings.offerSent', { count }));
    } catch (caught) {
      setOfferConfirm(false);
      if (caught instanceof RepoError && caught.code === 'not_authorized') setOfferError(t('admin.notAuthorized'));
      else setOfferError(t('common.errorGeneric'));
    } finally {
      setSendingOffer(false);
    }
  };

  const tabOptions: { value: Tab; label: string }[] = [
    { value: 'business', label: t('settings.business') },
    { value: 'banners', label: t('settings.banners') },
    { value: 'offer', label: t('settings.offerTitle') },
  ];

  return (
    <AdminGuard title={t('admin.settings')} subtitle={t('admin.settingsSub')}>
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={48}>
        <PageHeader
          title={t('admin.settings')}
          subtitle={t('admin.settingsSub')}
          right={tab === 'banners' ? <GlassButton label={t('settings.bannerNew')} icon="add-outline" size="sm" onPress={openNewBanner} /> : undefined}
        />

        <View style={{ marginBottom: spacing.lg }}>
          <SegmentedControl<Tab> options={tabOptions} value={tab} onChange={setTab} />
        </View>

        {tab === 'business' ? (
          <>
            <GlassSurface contentStyle={styles.cardContent}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('settings.business')}</Text>
              <InlineNotice icon="pricetag-outline" text={t('settings.discountsHint')} />
              <TextField label={t('settings.brand')} value={brand} onChangeText={setBrand} required />
              <View style={styles.twoRow}>
                <TextField label={t('settings.city')} value={city} onChangeText={setCity} required />
                <TextField label={t('settings.country')} value={country} onChangeText={setCountry} />
              </View>
              <LocalizedField label={t('settings.landmark')} value={landmark} onChange={setLandmark} />
              <LocalizedField label={t('settings.address')} value={address} onChange={setAddress} />
              <LocalizedField label={t('settings.workingHours')} value={workingHours} onChange={setWorkingHours} />
              <LocalizedField label={t('settings.about')} value={about} onChange={setAbout} multiline />
            </GlassSurface>

            <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('settings.contacts')}</Text>
              <TextField label={t('settings.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" required />
              <TextField label={t('settings.whatsapp')} value={whatsapp} onChangeText={setWhatsapp} placeholder={t('auth.phonePlaceholder')} autoCapitalize="none" />
              <TextField label={t('settings.telegram')} value={telegram} onChangeText={setTelegram} placeholder="https://t.me/…" autoCapitalize="none" />
              <TextField label={t('settings.instagram')} value={instagram} onChangeText={setInstagram} placeholder="https://instagram.com/…" autoCapitalize="none" />
              <TextField label={t('settings.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder={t('auth.emailPlaceholder')} />
            </GlassSurface>

            {settingsError ? <InlineNotice icon="alert-circle-outline" text={settingsError} tone="error" /> : null}
            <GlassButton label={t('common.save')} icon="checkmark-circle-outline" size="lg" onPress={saveSettings} loading={savingSettings} disabled={savingSettings} fullWidth style={{ marginTop: spacing.md }} />
          </>
        ) : null}

        {tab === 'banners' ? (
          banners.length === 0 ? (
            <EmptyState icon="image-outline" title={t('settings.banners')} text={t('settings.bannersSub')} actionLabel={t('settings.bannerNew')} onAction={openNewBanner} />
          ) : (
            <View style={{ gap: 10 }}>
              {banners.map((banner) => (
                <GlassSurface key={banner.id} contentStyle={styles.bannerCard}>
                  <Photo uri={banner.imageUrl} style={styles.bannerThumb} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[styles.bannerTitle, { color: theme.text }]} numberOfLines={2}>
                      {localize(banner.title, language)}
                    </Text>
                    <Text style={[styles.meta, { color: theme.textSecondary }]} numberOfLines={2}>
                      {localize(banner.subtitle, language)}
                    </Text>
                    <Text style={[styles.target, { color: theme.primary }]} numberOfLines={1}>
                      → {banner.ctaTarget}
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                      <Badge label={banner.isActive ? t('settings.bannerActive') : t('common.no')} tone={banner.isActive ? 'success' : 'secondary'} icon={banner.isActive ? 'eye-outline' : 'eye-off-outline'} />
                      <Badge label={`${t('settings.bannerSort')}: ${banner.sortOrder}`} tone="info" />
                    </View>
                  </View>
                  <View style={{ gap: 6 }}>
                    <GlassIconButton icon="create-outline" size={38} iconSize={18} onPress={() => openEditBanner(banner)} accessibilityLabel={`${t('common.edit')}: ${localize(banner.title, language)}`} />
                    <GlassIconButton icon="trash-outline" size={38} iconSize={18} tint={theme.danger} onPress={() => setDeleteBannerTarget(banner)} accessibilityLabel={`${t('common.delete')}: ${localize(banner.title, language)}`} />
                  </View>
                </GlassSurface>
              ))}
            </View>
          )
        ) : null}

        {tab === 'offer' ? (
          <GlassSurface contentStyle={styles.cardContent}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('settings.offerTitle')}</Text>
            <Text style={[styles.hint, { color: theme.textSecondary }]}>{t('settings.offerHint')}</Text>
            <LocalizedField label={t('settings.bannerTitle')} value={offerTitle} onChange={setOfferTitle} placeholder={t('notif.defaultOfferTitle')} required />
            <LocalizedField label={t('form.description')} value={offerBody} onChange={setOfferBody} placeholder={t('notif.defaultOfferBody')} multiline required />
            {offerError ? <InlineNotice icon="alert-circle-outline" text={offerError} tone="error" /> : null}
            <GlassButton
              label={t('settings.offerSend')}
              icon="paper-plane-outline"
              size="lg"
              fullWidth
              onPress={() => {
                setOfferError(null);
                if (!offerTitle.ru.trim() || !offerBody.ru.trim()) {
                  setOfferError(t('common.requiredFields'));
                  return;
                }
                setOfferConfirm(true);
              }}
            />
          </GlassSurface>
        ) : null}

        {/* Banner editor */}
        <DialogShell visible={bannerOpen} title={editingBanner ? t('settings.bannerEdit') : t('settings.bannerNew')} onClose={() => !savingBanner && setBannerOpen(false)}>
          <LocalizedField label={t('settings.bannerTitle')} value={bnTitle} onChange={setBnTitle} required />
          <LocalizedField label={t('settings.bannerSubtitle')} value={bnSubtitle} onChange={setBnSubtitle} />
          <TextField label={t('settings.bannerImage')} value={bnImage} onChangeText={setBnImage} placeholder={t('form.imageUrlPlaceholder')} autoCapitalize="none" />
          {bnImage ? <Photo uri={bnImage} style={styles.coverPreview} /> : null}
          <GlassButton label={uploading ? t('common.uploading') : t('form.pickImage')} icon="cloud-upload-outline" size="sm" variant="glass" onPress={pickBannerImage} loading={uploading} disabled={uploading} />
          <LocalizedField label={t('settings.bannerButton')} value={bnButton} onChange={setBnButton} required />
          <TextField label={t('settings.bannerTarget')} value={bnTarget} onChangeText={setBnTarget} hint={t('settings.bannerTargetHint')} autoCapitalize="none" />
          <TextField label={t('settings.bannerSort')} value={bnSort} onChangeText={setBnSort} keyboardType="number-pad" />
          <ToggleRow label={t('settings.bannerActive')} value={bnActive} onValueChange={setBnActive} />
          {bannerError ? <InlineNotice icon="alert-circle-outline" text={bannerError} tone="error" /> : null}
          <View style={styles.dialogActions}>
            <GlassButton label={t('common.cancel')} variant="glass" onPress={() => setBannerOpen(false)} disabled={savingBanner} style={{ flex: 1 }} />
            <GlassButton label={t('common.save')} onPress={saveBanner} loading={savingBanner} disabled={savingBanner || uploading} style={{ flex: 1 }} />
          </View>
        </DialogShell>

        <ConfirmModal
          visible={Boolean(deleteBannerTarget)}
          title={t('common.delete')}
          message={deleteBannerTarget ? t('settings.bannerDeleteConfirm', { title: localize(deleteBannerTarget.title, language) }) : undefined}
          confirmLabel={t('common.delete')}
          destructive
          busy={deletingBanner}
          onCancel={() => setDeleteBannerTarget(null)}
          onConfirm={confirmDeleteBanner}
        />

        <ConfirmModal
          visible={offerConfirm}
          title={t('settings.offerTitle')}
          message={t('settings.offerConfirm', { title: localize(offerTitle, language) })}
          confirmLabel={t('settings.offerSend')}
          busy={sendingOffer}
          onCancel={() => setOfferConfirm(false)}
          onConfirm={sendOffer}
        />
      </Screen>
    </AdminGuard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.md,
  },
  cardContent: {
    padding: 18,
    gap: 13,
  },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    letterSpacing: -0.35,
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  twoRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  bannerThumb: {
    width: 78,
    height: 92,
    borderRadius: 16,
  },
  bannerTitle: {
    fontFamily: fonts.semibold,
    fontSize: 14.5,
    lineHeight: 19,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  target: {
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  coverPreview: {
    width: '100%',
    height: 140,
    borderRadius: 16,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.xs,
  },
});
