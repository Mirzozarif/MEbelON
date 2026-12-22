import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AdminGuard } from '@/components/domain/AdminGuard';
import { LocalizedField, SelectField, TextField, ToggleRow, type SelectOption } from '@/components/ui/Form';
import { Badge, GlassButton, GlassIconButton, GlassSurface } from '@/components/ui/Glass';
import { EmptyState, InlineNotice, PageHeader, Screen } from '@/components/ui/Layout';
import { Photo } from '@/components/ui/Media';
import { ConfirmModal, DialogShell } from '@/components/ui/Modal';
import { useApp } from '@/context/AppContext';
import { RepoError } from '@/data/repository';
import { furnitureTypeKey } from '@/i18n';
import { fonts, spacing } from '@/theme';
import { FURNITURE_TYPES, type Category, type FurnitureType, type LocalizedText } from '@/types';
import { newId } from '@/utils/id';
import { pickImageFromLibrary } from '@/utils/pickImage';
import { localize } from '@/utils/text';

const emptyText = (): LocalizedText => ({ ru: '', tj: '', en: '' });

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function AdminCategoriesScreen() {
  const { theme, t, language, data, repo, refresh, notify } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState<LocalizedText>(emptyText());
  const [description, setDescription] = useState<LocalizedText>(emptyText());
  const [slug, setSlug] = useState('');
  const [icon, setIcon] = useState('cube-outline');
  const [coverUrl, setCoverUrl] = useState('');
  const [calcType, setCalcType] = useState<FurnitureType>('cabinet');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categories = useMemo(() => [...data.categories].sort((a, b) => a.sortOrder - b.sortOrder), [data.categories]);
  const typeOptions: SelectOption[] = useMemo(
    () => FURNITURE_TYPES.map((value) => ({ value, label: t(furnitureTypeKey(value)) })),
    [t],
  );

  const openNew = () => {
    setEditing(null);
    setName(emptyText());
    setDescription(emptyText());
    setSlug('');
    setIcon('cube-outline');
    setCoverUrl('');
    setCalcType('cabinet');
    setSortOrder(String(categories.length > 0 ? Math.max(...categories.map((item) => item.sortOrder)) + 1 : 1));
    setIsActive(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setName(category.name);
    setDescription(category.description);
    setSlug(category.slug);
    setIcon(category.icon);
    setCoverUrl(category.coverUrl);
    setCalcType(category.calculatorType);
    setSortOrder(String(category.sortOrder));
    setIsActive(category.isActive);
    setError(null);
    setModalOpen(true);
  };

  const pickCover = async () => {
    if (!repo) return;
    setUploading(true);
    try {
      const file = await pickImageFromLibrary(0.55);
      if (!file) return;
      const uploaded = await repo.uploadImage('product-images', file);
      setCoverUrl(uploaded.url);
    } catch {
      setError(t('common.photoError'));
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!repo) return;
    setError(null);
    if (!name.ru.trim()) {
      setError(t('common.requiredFields'));
      return;
    }
    const finalSlug = slug.trim().toLowerCase() || slugify(name.en || name.ru) || `category-${Date.now()}`;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(finalSlug)) {
      setError(t('form.slugHint'));
      return;
    }
    const order = Number(sortOrder.replace(',', '.'));
    if (!Number.isFinite(order) || order < 0) {
      setError(t('form.invalidNumber'));
      return;
    }
    const category: Category = {
      id: editing?.id ?? newId(),
      slug: finalSlug,
      name,
      description,
      icon: icon.trim() || 'cube-outline',
      coverUrl: coverUrl.trim(),
      calculatorType: calcType,
      sortOrder: Math.round(order),
      isActive,
    };
    setSaving(true);
    try {
      await repo.saveCategory(category);
      await refresh();
      notify(t('cat.saved'));
      setModalOpen(false);
    } catch (caught) {
      if (caught instanceof RepoError && caught.code === 'not_authorized') setError(t('admin.notAuthorized'));
      else setError(t('common.errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !repo) return;
    setDeleting(true);
    try {
      await repo.deleteCategory(deleteTarget.id);
      await refresh();
      notify(t('common.deleted'));
      setDeleteTarget(null);
    } catch (caught) {
      if (caught instanceof RepoError && caught.code === 'category_in_use') notify(t('cat.inUse'), 'error');
      else if (caught instanceof RepoError && caught.code === 'not_authorized') notify(t('admin.notAuthorized'), 'error');
      else notify(t('common.errorGeneric'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminGuard title={t('admin.categories')} subtitle={t('admin.categoriesSub')}>
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={40}>
        <PageHeader
          title={t('admin.categories')}
          subtitle={t('admin.categoriesSub')}
          right={<GlassButton label={t('cat.new')} icon="add-outline" size="sm" onPress={openNew} />}
        />

        {categories.length === 0 ? (
          <EmptyState icon="grid-outline" title={t('home.empty')} actionLabel={t('cat.new')} onAction={openNew} />
        ) : (
          <View style={{ gap: 10 }}>
            {categories.map((category) => (
              <GlassSurface key={category.id} contentStyle={styles.card}>
                <Photo uri={category.coverUrl} style={styles.thumb} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
                    {localize(category.name, language) || category.slug}
                  </Text>
                  <Text style={[styles.meta, { color: theme.textSecondary }]}>
                    /{category.slug} · {t(furnitureTypeKey(category.calculatorType))}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                    <Badge label={category.isActive ? t('cat.active') : t('common.no')} tone={category.isActive ? 'success' : 'secondary'} icon={category.isActive ? 'eye-outline' : 'eye-off-outline'} />
                    <Badge label={`${t('cat.sort')}: ${category.sortOrder}`} tone="info" />
                  </View>
                </View>
                <View style={{ gap: 6 }}>
                  <GlassIconButton icon="create-outline" size={38} iconSize={18} onPress={() => openEdit(category)} accessibilityLabel={`${t('common.edit')}: ${localize(category.name, language)}`} />
                  <GlassIconButton icon="trash-outline" size={38} iconSize={18} tint={theme.danger} onPress={() => setDeleteTarget(category)} accessibilityLabel={`${t('common.delete')}: ${localize(category.name, language)}`} />
                </View>
              </GlassSurface>
            ))}
          </View>
        )}

        <DialogShell visible={modalOpen} title={editing ? t('cat.edit') : t('cat.new')} onClose={() => !saving && setModalOpen(false)}>
          <LocalizedField label={t('cat.name')} value={name} onChange={setName} required />
          <LocalizedField label={t('cat.description')} value={description} onChange={setDescription} multiline />
          <TextField label={t('form.slug')} value={slug} onChangeText={setSlug} hint={t('form.slugHint')} autoCapitalize="none" />
          <TextField label={t('cat.icon')} value={icon} onChangeText={setIcon} hint={t('cat.iconHint')} autoCapitalize="none" />
          <TextField label={t('cat.cover')} value={coverUrl} onChangeText={setCoverUrl} placeholder={t('form.imageUrlPlaceholder')} autoCapitalize="none" />
          {coverUrl ? <Photo uri={coverUrl} style={styles.coverPreview} /> : null}
          <GlassButton label={uploading ? t('common.uploading') : t('form.pickImage')} icon="cloud-upload-outline" size="sm" variant="glass" onPress={pickCover} loading={uploading} disabled={uploading} />
          <SelectField label={t('cat.type')} value={calcType} options={typeOptions} onChange={(value) => setCalcType(value as FurnitureType)} />
          <TextField label={t('cat.sort')} value={sortOrder} onChangeText={setSortOrder} keyboardType="number-pad" />
          <ToggleRow label={t('cat.active')} value={isActive} onValueChange={setIsActive} />
          {error ? <InlineNotice icon="alert-circle-outline" text={error} tone="error" /> : null}
          <View style={styles.dialogActions}>
            <GlassButton label={t('common.cancel')} variant="glass" onPress={() => setModalOpen(false)} disabled={saving} style={{ flex: 1 }} />
            <GlassButton label={t('common.save')} onPress={save} loading={saving} disabled={saving || uploading} style={{ flex: 1 }} />
          </View>
        </DialogShell>

        <ConfirmModal
          visible={Boolean(deleteTarget)}
          title={t('common.delete')}
          message={deleteTarget ? t('cat.deleteConfirm', { name: localize(deleteTarget.name, language) || deleteTarget.slug }) : undefined}
          confirmLabel={t('common.delete')}
          destructive
          busy={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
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
  coverPreview: {
    width: '100%',
    height: 130,
    borderRadius: 16,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.xs,
  },
});
