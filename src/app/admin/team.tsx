import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AdminGuard } from '@/components/domain/AdminGuard';
import { ReviewCard } from '@/components/domain/Orders';
import { LocalizedField, SegmentedControl, SelectField, TextField, ToggleRow, type SelectOption } from '@/components/ui/Form';
import { Badge, GlassButton, GlassIconButton, GlassSurface, PressableScale } from '@/components/ui/Glass';
import { EmptyState, InlineNotice, PageHeader, Screen } from '@/components/ui/Layout';
import { Avatar, Photo } from '@/components/ui/Media';
import { ConfirmModal, DialogShell } from '@/components/ui/Modal';
import { useApp } from '@/context/AppContext';
import { RepoError } from '@/data/repository';
import { fonts, spacing } from '@/theme';
import type { LocalizedText, Master, PortfolioProject, Review, ReviewStatus } from '@/types';
import { formatDate, formatMoney, fromDateInput, toDateInput } from '@/utils/format';
import { newId } from '@/utils/id';
import { pickImageFromLibrary } from '@/utils/pickImage';
import { localize } from '@/utils/text';

type Tab = 'masters' | 'portfolio' | 'reviews';

const emptyText = (): LocalizedText => ({ ru: '', tj: '', en: '' });

function isValidDateInput(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime());
}

function mergeLocalizedList(previous: LocalizedText[] | undefined, raw: string, language: 'ru' | 'tj' | 'en'): LocalizedText[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((value, index) => ({ ...(previous?.[index] ?? emptyText()), [language]: value }));
}

export default function AdminTeamScreen() {
  const { theme, t, language, data, repo, refresh, notify } = useApp();
  const [tab, setTab] = useState<Tab>('masters');

  // ------------------------------------------------------------ Masters
  const masters = useMemo(() => [...data.masters].sort((a, b) => a.sortOrder - b.sortOrder), [data.masters]);
  const [masterOpen, setMasterOpen] = useState(false);
  const [editingMaster, setEditingMaster] = useState<Master | null>(null);
  const [mrName, setMrName] = useState('');
  const [mrSpec, setMrSpec] = useState<LocalizedText>(emptyText());
  const [mrBio, setMrBio] = useState<LocalizedText>(emptyText());
  const [mrPhoto, setMrPhoto] = useState('');
  const [mrExperience, setMrExperience] = useState('0');
  const [mrCompleted, setMrCompleted] = useState('0');
  const [mrPhone, setMrPhone] = useState('');
  const [mrWhatsapp, setMrWhatsapp] = useState('');
  const [mrTelegram, setMrTelegram] = useState('');
  const [mrInstagram, setMrInstagram] = useState('');
  const [mrSort, setMrSort] = useState('0');
  const [mrActive, setMrActive] = useState(true);
  const [masterError, setMasterError] = useState<string | null>(null);
  const [savingMaster, setSavingMaster] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteMasterTarget, setDeleteMasterTarget] = useState<Master | null>(null);
  const [deletingMaster, setDeletingMaster] = useState(false);

  const openNewMaster = () => {
    setEditingMaster(null);
    setMrName('');
    setMrSpec(emptyText());
    setMrBio(emptyText());
    setMrPhoto('');
    setMrExperience('0');
    setMrCompleted('0');
    setMrPhone('');
    setMrWhatsapp('');
    setMrTelegram('');
    setMrInstagram('');
    setMrSort(String(masters.length > 0 ? Math.max(...masters.map((item) => item.sortOrder)) + 1 : 1));
    setMrActive(true);
    setMasterError(null);
    setMasterOpen(true);
  };

  const openEditMaster = (master: Master) => {
    setEditingMaster(master);
    setMrName(master.name);
    setMrSpec(master.specialization);
    setMrBio(master.bio);
    setMrPhoto(master.photoUrl);
    setMrExperience(String(master.experienceYears));
    setMrCompleted(String(master.completedProjects));
    setMrPhone(master.phone);
    setMrWhatsapp(master.whatsapp);
    setMrTelegram(master.telegram);
    setMrInstagram(master.instagram);
    setMrSort(String(master.sortOrder));
    setMrActive(master.isActive);
    setMasterError(null);
    setMasterOpen(true);
  };

  const pickMasterPhoto = async () => {
    if (!repo) return;
    setUploading(true);
    try {
      const file = await pickImageFromLibrary(0.55);
      if (!file) return;
      const uploaded = await repo.uploadImage('avatars', file);
      setMrPhoto(uploaded.url);
    } catch {
      setMasterError(t('common.photoError'));
    } finally {
      setUploading(false);
    }
  };

  const saveMaster = async () => {
    if (!repo) return;
    setMasterError(null);
    if (!mrName.trim() || !mrSpec.ru.trim()) {
      setMasterError(t('common.requiredFields'));
      return;
    }
    const experience = Number(mrExperience.replace(',', '.'));
    const completed = Number(mrCompleted.replace(',', '.'));
    const sort = Number(mrSort.replace(',', '.'));
    if (![experience, completed, sort].every((value) => Number.isFinite(value) && value >= 0)) {
      setMasterError(t('form.invalidNumber'));
      return;
    }
    const master: Master = {
      id: editingMaster?.id ?? newId(),
      name: mrName.trim(),
      specialization: mrSpec,
      experienceYears: Math.round(experience),
      bio: mrBio,
      photoUrl: mrPhoto.trim(),
      phone: mrPhone.trim(),
      whatsapp: mrWhatsapp.trim(),
      telegram: mrTelegram.trim(),
      instagram: mrInstagram.trim(),
      completedProjects: Math.round(completed),
      isActive: mrActive,
      sortOrder: Math.round(sort),
    };
    setSavingMaster(true);
    try {
      await repo.saveMaster(master);
      await refresh();
      notify(t('team.masterSaved'));
      setMasterOpen(false);
    } catch (caught) {
      if (caught instanceof RepoError && caught.code === 'not_authorized') setMasterError(t('admin.notAuthorized'));
      else setMasterError(t('common.errorGeneric'));
    } finally {
      setSavingMaster(false);
    }
  };

  const confirmDeleteMaster = async () => {
    if (!deleteMasterTarget || !repo) return;
    setDeletingMaster(true);
    try {
      await repo.deleteMaster(deleteMasterTarget.id);
      await refresh();
      void loadProjects();
      notify(t('common.deleted'));
      setDeleteMasterTarget(null);
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setDeletingMaster(false);
    }
  };

  // ------------------------------------------------------------ Portfolio
  const [allProjects, setAllProjects] = useState<PortfolioProject[]>([]);
  const [projectOpen, setProjectOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<PortfolioProject | null>(null);
  const [prTitle, setPrTitle] = useState<LocalizedText>(emptyText());
  const [prDescription, setPrDescription] = useState<LocalizedText>(emptyText());
  const [prCategory, setPrCategory] = useState('');
  const [prImages, setPrImages] = useState<string[]>([]);
  const [prImageUrl, setPrImageUrl] = useState('');
  const [prMaterials, setPrMaterials] = useState('');
  const [prWidth, setPrWidth] = useState('');
  const [prHeight, setPrHeight] = useState('');
  const [prDepth, setPrDepth] = useState('');
  const [prPrice, setPrPrice] = useState('');
  const [prDate, setPrDate] = useState('');
  const [prMaster, setPrMaster] = useState('');
  const [prPublished, setPrPublished] = useState(true);
  const [projectError, setProjectError] = useState<string | null>(null);
  const [savingProject, setSavingProject] = useState(false);
  const [deleteProjectTarget, setDeleteProjectTarget] = useState<PortfolioProject | null>(null);
  const [deletingProject, setDeletingProject] = useState(false);

  const loadProjects = async () => {
    if (!repo) return;
    try {
      setAllProjects(await repo.getPortfolio(true));
    } catch {
      // keep the previous list
    }
  };

  useEffect(() => {
    void loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo]);

  const openNewProject = () => {
    setEditingProject(null);
    setPrTitle(emptyText());
    setPrDescription(emptyText());
    setPrCategory(data.categories[0]?.id ?? '');
    setPrImages([]);
    setPrImageUrl('');
    setPrMaterials('');
    setPrWidth('');
    setPrHeight('');
    setPrDepth('');
    setPrPrice('');
    setPrDate(toDateInput(new Date().toISOString()));
    setPrMaster('');
    setPrPublished(true);
    setProjectError(null);
    setProjectOpen(true);
  };

  const openEditProject = (project: PortfolioProject) => {
    setEditingProject(project);
    setPrTitle(project.title);
    setPrDescription(project.description);
    setPrCategory(project.categoryId);
    setPrImages(project.images);
    setPrImageUrl('');
    setPrMaterials(project.materials.map((item) => localize(item, language)).join(', '));
    setPrWidth(String(project.widthCm));
    setPrHeight(String(project.heightCm));
    setPrDepth(String(project.depthCm));
    setPrPrice(String(project.approximatePrice));
    setPrDate(toDateInput(project.completedAt));
    setPrMaster(project.masterId ?? '');
    setPrPublished(project.isPublished);
    setProjectError(null);
    setProjectOpen(true);
  };

  const addProjectImageUrl = () => {
    const value = prImageUrl.trim();
    if (!/^(https?:\/\/|data:image\/)/i.test(value)) {
      setProjectError(t('common.errorGeneric'));
      return;
    }
    setPrImages((previous) => [...previous, value]);
    setPrImageUrl('');
    setProjectError(null);
  };

  const pickProjectImage = async () => {
    if (!repo) return;
    setUploading(true);
    try {
      const file = await pickImageFromLibrary(0.55);
      if (!file) return;
      const uploaded = await repo.uploadImage('portfolio', file);
      setPrImages((previous) => [...previous, uploaded.url]);
    } catch {
      setProjectError(t('common.photoError'));
    } finally {
      setUploading(false);
    }
  };

  const categoryOptions: SelectOption[] = data.categories.map((category) => ({ value: category.id, label: localize(category.name, language) || category.slug }));
  const projectMasterOptions: SelectOption[] = useMemo(
    () => [{ value: '', label: t('order.noMaster') }, ...masters.map((master) => ({ value: master.id, label: master.name }))],
    [masters, t],
  );

  const saveProject = async () => {
    if (!repo) return;
    setProjectError(null);
    if (!prTitle.ru.trim() || !prCategory) {
      setProjectError(t('common.requiredFields'));
      return;
    }
    if (prImages.length === 0) {
      setProjectError(t('form.noImages'));
      return;
    }
    const dateText = prDate.trim();
    if (dateText && !isValidDateInput(dateText)) {
      setProjectError(t('order.invalidDate'));
      return;
    }
    const w = Number(prWidth.replace(',', '.'));
    const h = Number(prHeight.replace(',', '.'));
    const d = Number(prDepth.replace(',', '.'));
    const price = Number(prPrice.replace(',', '.') || '0');
    if (![w, h, d, price].every((value) => Number.isFinite(value) && value >= 0) || w <= 0 || h <= 0 || d <= 0) {
      setProjectError(t('form.invalidNumber'));
      return;
    }
    const project: PortfolioProject = {
      id: editingProject?.id ?? newId(),
      title: prTitle,
      description: prDescription,
      categoryId: prCategory,
      images: prImages,
      materials: mergeLocalizedList(editingProject?.materials, prMaterials, language),
      widthCm: w,
      heightCm: h,
      depthCm: d,
      approximatePrice: Math.round(price * 100) / 100,
      completedAt: (dateText && fromDateInput(dateText)) || new Date().toISOString(),
      masterId: prMaster || null,
      isPublished: prPublished,
      createdAt: editingProject?.createdAt ?? new Date().toISOString(),
    };
    setSavingProject(true);
    try {
      await repo.saveProject(project);
      await Promise.all([refresh(), loadProjects()]);
      notify(t('team.projectSaved'));
      setProjectOpen(false);
    } catch (caught) {
      if (caught instanceof RepoError && caught.code === 'not_authorized') setProjectError(t('admin.notAuthorized'));
      else setProjectError(t('common.errorGeneric'));
    } finally {
      setSavingProject(false);
    }
  };

  const confirmDeleteProject = async () => {
    if (!deleteProjectTarget || !repo) return;
    setDeletingProject(true);
    try {
      await repo.deleteProject(deleteProjectTarget.id);
      await Promise.all([refresh(), loadProjects()]);
      notify(t('common.deleted'));
      setDeleteProjectTarget(null);
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setDeletingProject(false);
    }
  };

  // ------------------------------------------------------------ Reviews
  const [allReviews, setAllReviews] = useState<Review[]>([]);
  const [reviewBusy, setReviewBusy] = useState<string | null>(null);
  const [deleteReviewTarget, setDeleteReviewTarget] = useState<Review | null>(null);

  const loadReviews = async () => {
    if (!repo) return;
    try {
      setAllReviews(await repo.getReviews(true));
    } catch {
      // keep the previous list
    }
  };

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!repo) return;
      try {
        const list = await repo.getReviews(true);
        if (!cancelled) setAllReviews(list);
      } catch {
        // keep the previous list
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [repo, data.reviews]);

  const moderateReview = async (review: Review, status: ReviewStatus) => {
    if (!repo) return;
    setReviewBusy(review.id);
    try {
      await repo.moderateReview(review.id, status);
      await Promise.all([refresh(), loadReviews()]);
      notify(t('team.reviewUpdated'));
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setReviewBusy(null);
    }
  };

  const confirmDeleteReview = async () => {
    if (!deleteReviewTarget || !repo) return;
    setReviewBusy(deleteReviewTarget.id);
    try {
      await repo.deleteReview(deleteReviewTarget.id);
      await Promise.all([refresh(), loadReviews()]);
      notify(t('common.deleted'));
      setDeleteReviewTarget(null);
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setReviewBusy(null);
    }
  };

  const categoryName = (id: string) => {
    const category = data.categories.find((item) => item.id === id);
    return category ? localize(category.name, language) : '—';
  };

  const tabOptions: { value: Tab; label: string }[] = [
    { value: 'masters', label: t('team.masters') },
    { value: 'portfolio', label: t('team.portfolio') },
    { value: 'reviews', label: t('team.reviews') },
  ];

  const addButton =
    tab === 'masters' ? (
      <GlassButton label={t('team.masterNew')} icon="add-outline" size="sm" onPress={openNewMaster} />
    ) : tab === 'portfolio' ? (
      <GlassButton label={t('team.projectNew')} icon="add-outline" size="sm" onPress={openNewProject} />
    ) : undefined;

  return (
    <AdminGuard title={t('admin.team')} subtitle={t('admin.teamSub')}>
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={48}>
        <PageHeader title={t('admin.team')} subtitle={t('admin.teamSub')} right={addButton} />

        <View style={{ marginBottom: spacing.lg }}>
          <SegmentedControl<Tab> options={tabOptions} value={tab} onChange={setTab} />
        </View>

        {/* Masters tab */}
        {tab === 'masters' ? (
          masters.length === 0 ? (
            <EmptyState icon="people-outline" title={t('masters.empty')} actionLabel={t('team.masterNew')} onAction={openNewMaster} />
          ) : (
            <View style={{ gap: 10 }}>
              {masters.map((master) => (
                <GlassSurface key={master.id} contentStyle={styles.card}>
                  <Avatar uri={master.photoUrl} name={master.name} size={56} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>{master.name}</Text>
                    <Text style={[styles.meta, { color: theme.textSecondary }]} numberOfLines={2}>{localize(master.specialization, language)}</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                      <Badge label={master.isActive ? t('team.masterActive') : t('common.no')} tone={master.isActive ? 'success' : 'secondary'} />
                      <Badge label={`${master.experienceYears} · ${master.completedProjects}`} tone="info" icon="briefcase-outline" />
                    </View>
                  </View>
                  <View style={{ gap: 6 }}>
                    <GlassIconButton icon="create-outline" size={38} iconSize={18} onPress={() => openEditMaster(master)} accessibilityLabel={`${t('common.edit')}: ${master.name}`} />
                    <GlassIconButton icon="trash-outline" size={38} iconSize={18} tint={theme.danger} onPress={() => setDeleteMasterTarget(master)} accessibilityLabel={`${t('common.delete')}: ${master.name}`} />
                  </View>
                </GlassSurface>
              ))}
            </View>
          )
        ) : null}

        {/* Portfolio tab */}
        {tab === 'portfolio' ? (
          allProjects.length === 0 ? (
            <EmptyState icon="images-outline" title={t('portfolio.empty')} actionLabel={t('team.projectNew')} onAction={openNewProject} />
          ) : (
            <View style={{ gap: 10 }}>
              {allProjects.map((project) => (
                <GlassSurface key={project.id} contentStyle={styles.card}>
                  <Photo uri={project.images[0]} style={styles.thumb} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>{localize(project.title, language)}</Text>
                    <Text style={[styles.meta, { color: theme.textSecondary }]}>
                      {categoryName(project.categoryId)} · {formatMoney(project.approximatePrice, language)} · {formatDate(project.completedAt, language)}
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                      <Badge label={project.isPublished ? t('team.projectPublished') : t('common.no')} tone={project.isPublished ? 'success' : 'secondary'} icon={project.isPublished ? 'eye-outline' : 'eye-off-outline'} />
                    </View>
                  </View>
                  <View style={{ gap: 6 }}>
                    <GlassIconButton icon="create-outline" size={38} iconSize={18} onPress={() => openEditProject(project)} accessibilityLabel={`${t('common.edit')}: ${localize(project.title, language)}`} />
                    <GlassIconButton icon="trash-outline" size={38} iconSize={18} tint={theme.danger} onPress={() => setDeleteProjectTarget(project)} accessibilityLabel={`${t('common.delete')}: ${localize(project.title, language)}`} />
                  </View>
                </GlassSurface>
              ))}
            </View>
          )
        ) : null}

        {/* Reviews tab */}
        {tab === 'reviews' ? (
          <>
            <InlineNotice icon="shield-checkmark-outline" text={t('team.reviewHint')} />
            <View style={{ gap: 10, marginTop: spacing.md }}>
              {allReviews.length === 0 ? (
                <EmptyState icon="chatbubble-ellipses-outline" title={t('team.reviewsEmpty')} />
              ) : (
                allReviews.map((review) => {
                  const order = data.orders.find((item) => item.id === review.orderId);
                  const busy = reviewBusy === review.id;
                  return (
                    <View key={review.id} style={{ gap: 8 }}>
                      <ReviewCard review={review} showStatus />
                      <View style={styles.reviewMeta}>
                        {order ? (
                          <PressableScale onPress={() => undefined} accessibilityLabel={t('team.reviewOrder', { number: order.orderNumber })}>
                            <Text style={[styles.reviewOrder, { color: theme.primary }]}>{t('team.reviewOrder', { number: order.orderNumber })}</Text>
                          </PressableScale>
                        ) : <View />}
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                          {review.status !== 'approved' ? (
                            <GlassButton label={t('team.approve')} icon="checkmark-circle-outline" size="sm" variant="glass" onPress={() => moderateReview(review, 'approved')} disabled={busy} />
                          ) : null}
                          {review.status !== 'rejected' ? (
                            <GlassButton label={t('team.reject')} icon="close-circle-outline" size="sm" variant="glass" onPress={() => moderateReview(review, 'rejected')} disabled={busy} />
                          ) : null}
                          <GlassButton label={t('common.delete')} icon="trash-outline" size="sm" variant="ghost" onPress={() => setDeleteReviewTarget(review)} disabled={busy} />
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </>
        ) : null}

        {/* Master editor */}
        <DialogShell visible={masterOpen} title={editingMaster ? t('team.masterEdit') : t('team.masterNew')} onClose={() => !savingMaster && setMasterOpen(false)}>
          <TextField label={t('team.masterName')} value={mrName} onChangeText={setMrName} required autoCapitalize="words" />
          <LocalizedField label={t('team.masterSpecialization')} value={mrSpec} onChange={setMrSpec} required />
          <LocalizedField label={t('team.masterBio')} value={mrBio} onChange={setMrBio} multiline />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
            <Avatar uri={mrPhoto} name={mrName || 'M'} size={56} />
            <TextField label={t('team.masterPhoto')} value={mrPhoto} onChangeText={setMrPhoto} autoCapitalize="none" containerStyle={{ flex: 1 }} />
          </View>
          <GlassButton label={uploading ? t('common.uploading') : t('form.pickImage')} icon="cloud-upload-outline" size="sm" variant="glass" onPress={pickMasterPhoto} loading={uploading} disabled={uploading} />
          <View style={styles.tripleRow}>
            <TextField label={t('team.masterExperience')} value={mrExperience} onChangeText={setMrExperience} keyboardType="number-pad" />
            <TextField label={t('team.masterCompleted')} value={mrCompleted} onChangeText={setMrCompleted} keyboardType="number-pad" />
            <TextField label={t('cat.sort')} value={mrSort} onChangeText={setMrSort} keyboardType="number-pad" />
          </View>
          <TextField label={t('common.phone')} value={mrPhone} onChangeText={setMrPhone} keyboardType="phone-pad" placeholder={t('auth.phonePlaceholder')} />
          <TextField label={t('settings.whatsapp')} value={mrWhatsapp} onChangeText={setMrWhatsapp} autoCapitalize="none" />
          <TextField label={t('settings.telegram')} value={mrTelegram} onChangeText={setMrTelegram} autoCapitalize="none" />
          <TextField label={t('settings.instagram')} value={mrInstagram} onChangeText={setMrInstagram} autoCapitalize="none" />
          <ToggleRow label={t('team.masterActive')} value={mrActive} onValueChange={setMrActive} />
          {masterError ? <InlineNotice icon="alert-circle-outline" text={masterError} tone="error" /> : null}
          <View style={styles.dialogActions}>
            <GlassButton label={t('common.cancel')} variant="glass" onPress={() => setMasterOpen(false)} disabled={savingMaster} style={{ flex: 1 }} />
            <GlassButton label={t('common.save')} onPress={saveMaster} loading={savingMaster} disabled={savingMaster || uploading} style={{ flex: 1 }} />
          </View>
        </DialogShell>

        {/* Project editor */}
        <DialogShell visible={projectOpen} title={editingProject ? t('team.projectEdit') : t('team.projectNew')} onClose={() => !savingProject && setProjectOpen(false)}>
          <LocalizedField label={t('team.projectTitle')} value={prTitle} onChange={setPrTitle} required />
          <LocalizedField label={t('team.projectDescription')} value={prDescription} onChange={setPrDescription} multiline />
          {data.categories.length === 0 ? (
            <InlineNotice icon="alert-circle-outline" text={t('form.required')} tone="warning" />
          ) : (
            <SelectField label={t('team.projectCategory')} value={prCategory} options={categoryOptions} onChange={setPrCategory} />
          )}
          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>{t('form.images')}</Text>
          {prImages.length === 0 ? (
            <InlineNotice icon="image-outline" text={t('form.noImages')} tone="warning" />
          ) : (
            <View style={styles.imagesGrid}>
              {prImages.map((uri, index) => (
                <View key={`${uri.slice(0, 48)}-${index}`} style={styles.imageItem}>
                  <Photo uri={uri} style={styles.imageThumb} />
                  <PressableScale onPress={() => setPrImages((previous) => previous.filter((_, i) => i !== index))} accessibilityLabel={t('common.remove')} style={[styles.imageRemove, { backgroundColor: theme.danger }]}>
                    <Ionicons name="close" size={14} color="#FFFFFF" />
                  </PressableScale>
                </View>
              ))}
            </View>
          )}
          <TextField label={t('form.imageUrl')} value={prImageUrl} onChangeText={setPrImageUrl} placeholder={t('form.imageUrlPlaceholder')} autoCapitalize="none" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <GlassButton label={t('form.addImage')} icon="link-outline" size="sm" variant="glass" onPress={addProjectImageUrl} style={{ flexGrow: 1 }} />
            <GlassButton label={uploading ? t('common.uploading') : t('form.pickImage')} icon="cloud-upload-outline" size="sm" variant="glass" onPress={pickProjectImage} loading={uploading} disabled={uploading} style={{ flexGrow: 1 }} />
          </View>
          <TextField label={t('team.projectMaterials')} value={prMaterials} onChangeText={setPrMaterials} placeholder={t('team.projectMaterialsPlaceholder')} />
          <View style={styles.tripleRow}>
            <TextField label={t('builder.width')} value={prWidth} onChangeText={setPrWidth} keyboardType="decimal-pad" placeholder="0" />
            <TextField label={t('builder.height')} value={prHeight} onChangeText={setPrHeight} keyboardType="decimal-pad" placeholder="0" />
            <TextField label={t('builder.depth')} value={prDepth} onChangeText={setPrDepth} keyboardType="decimal-pad" placeholder="0" />
          </View>
          <View style={styles.tripleRow}>
            <TextField label={t('team.projectPrice')} value={prPrice} onChangeText={setPrPrice} keyboardType="decimal-pad" placeholder="0" />
            <TextField label={t('team.projectDate')} value={prDate} onChangeText={setPrDate} placeholder={t('order.datePlaceholder')} autoCapitalize="none" />
          </View>
          <SelectField label={t('team.projectMaster')} value={prMaster} options={projectMasterOptions} onChange={setPrMaster} />
          <ToggleRow label={t('team.projectPublished')} value={prPublished} onValueChange={setPrPublished} />
          {projectError ? <InlineNotice icon="alert-circle-outline" text={projectError} tone="error" /> : null}
          <View style={styles.dialogActions}>
            <GlassButton label={t('common.cancel')} variant="glass" onPress={() => setProjectOpen(false)} disabled={savingProject} style={{ flex: 1 }} />
            <GlassButton label={t('common.save')} onPress={saveProject} loading={savingProject} disabled={savingProject || uploading} style={{ flex: 1 }} />
          </View>
        </DialogShell>

        <ConfirmModal
          visible={Boolean(deleteMasterTarget)}
          title={t('common.delete')}
          message={deleteMasterTarget ? t('team.masterDeleteConfirm', { name: deleteMasterTarget.name }) : undefined}
          confirmLabel={t('common.delete')}
          destructive
          busy={deletingMaster}
          onCancel={() => setDeleteMasterTarget(null)}
          onConfirm={confirmDeleteMaster}
        />
        <ConfirmModal
          visible={Boolean(deleteProjectTarget)}
          title={t('common.delete')}
          message={deleteProjectTarget ? t('team.projectDeleteConfirm', { title: localize(deleteProjectTarget.title, language) }) : undefined}
          confirmLabel={t('common.delete')}
          destructive
          busy={deletingProject}
          onCancel={() => setDeleteProjectTarget(null)}
          onConfirm={confirmDeleteProject}
        />
        <ConfirmModal
          visible={Boolean(deleteReviewTarget)}
          title={t('common.delete')}
          message={deleteReviewTarget ? t('team.reviewDeleteConfirm', { name: deleteReviewTarget.customerName }) : undefined}
          confirmLabel={t('common.delete')}
          destructive
          busy={Boolean(deleteReviewTarget && reviewBusy === deleteReviewTarget.id)}
          onCancel={() => setDeleteReviewTarget(null)}
          onConfirm={confirmDeleteReview}
        />
      </Screen>
    </AdminGuard>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 16,
  },
  name: {
    fontFamily: fonts.semibold,
    fontSize: 14.5,
    lineHeight: 19,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  reviewMeta: {
    gap: 8,
    paddingHorizontal: 2,
  },
  reviewOrder: {
    fontFamily: fonts.semibold,
    fontSize: 13,
  },
  fieldLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
  },
  imagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  imageItem: {
    width: 86,
    height: 86,
  },
  imageThumb: {
    width: 86,
    height: 86,
    borderRadius: 16,
  },
  imageRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripleRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.xs,
  },
});
