import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AdminGuard } from '@/components/domain/AdminGuard';
import { ColorSwatch, LocalizedField, SelectField, TextField, ToggleRow, type SelectOption } from '@/components/ui/Form';
import { Chip, GlassButton, GlassSurface, PressableScale } from '@/components/ui/Glass';
import { EmptyState, InlineNotice, PageHeader, Screen } from '@/components/ui/Layout';
import { Photo } from '@/components/ui/Media';
import { ConfirmModal } from '@/components/ui/Modal';
import { useApp } from '@/context/AppContext';
import { RepoError } from '@/data/repository';
import { fonts, spacing } from '@/theme';
import type { LocalizedText, Product, ProductColor } from '@/types';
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

export default function ProductEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { theme, t, language, data, repo, refresh, notify } = useApp();
  const existing = useMemo(() => (id ? data.products.find((item) => item.id === id) : undefined), [data.products, id]);

  const [name, setName] = useState<LocalizedText>(existing?.name ?? emptyText());
  const [description, setDescription] = useState<LocalizedText>(existing?.description ?? emptyText());
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? data.categories[0]?.id ?? '');
  const [slug, setSlug] = useState(existing?.slug ?? '');
  const [images, setImages] = useState<string[]>(existing?.images ?? []);
  const [imageUrl, setImageUrl] = useState('');
  const [price, setPrice] = useState(existing ? String(existing.startingPrice) : '');
  const [width, setWidth] = useState(existing ? String(existing.widthCm) : '');
  const [height, setHeight] = useState(existing ? String(existing.heightCm) : '');
  const [depth, setDepth] = useState(existing ? String(existing.depthCm) : '');
  const [discount, setDiscount] = useState(existing ? String(existing.discountPercent) : '0');
  const [featured, setFeatured] = useState(existing?.isFeatured ?? false);
  const [popular, setPopular] = useState(existing?.isPopular ?? false);
  const [active, setActive] = useState(existing?.isActive ?? true);
  const [materialIds, setMaterialIds] = useState<string[]>(existing?.materialIds ?? []);
  const [colors, setColors] = useState<ProductColor[]>(existing?.colors ?? []);
  const [options, setOptions] = useState<LocalizedText[]>(existing?.customizationOptions ?? []);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const categoryOptions: SelectOption[] = data.categories.map((category) => ({
    value: category.id,
    label: localize(category.name, language) || category.slug,
  }));

  const addImageUrl = () => {
    const value = imageUrl.trim();
    if (!/^(https?:\/\/|data:image\/)/i.test(value)) {
      setError(t('common.errorGeneric'));
      return;
    }
    setImages((previous) => [...previous, value]);
    setImageUrl('');
    setError(null);
  };

  const pickAndUpload = async () => {
    if (!repo) return;
    setUploading(true);
    setError(null);
    try {
      const file = await pickImageFromLibrary(0.55);
      if (!file) return;
      const uploaded = await repo.uploadImage('product-images', file);
      setImages((previous) => [...previous, uploaded.url]);
    } catch {
      setError(t('common.photoError'));
    } finally {
      setUploading(false);
    }
  };

  const updateColor = (index: number, patch: { name?: string; hex?: string }) => {
    setColors((previous) =>
      previous.map((color, i) => {
        if (i !== index) return color;
        if (patch.hex !== undefined) return { ...color, hex: patch.hex };
        return { ...color, name: { ...color.name, [language]: patch.name ?? '' } };
      }),
    );
  };

  const updateOption = (index: number, value: string) => {
    setOptions((previous) => previous.map((option, i) => (i === index ? { ...option, [language]: value } : option)));
  };

  const save = async () => {
    if (!repo) return;
    setError(null);
    const priceNum = Number(price.replace(',', '.'));
    const w = Number(width.replace(',', '.'));
    const h = Number(height.replace(',', '.'));
    const d = Number(depth.replace(',', '.'));
    const discountNum = Number(discount.replace(',', '.') || '0');
    if (!name.ru.trim() || !categoryId || images.length === 0 || !price.trim()) {
      setError(t('form.required'));
      return;
    }
    if (![priceNum, w, h, d].every((value) => Number.isFinite(value) && value > 0)) {
      setError(t('form.invalidNumber'));
      return;
    }
    if (!Number.isFinite(discountNum) || discountNum < 0 || discountNum > 90) {
      setError(t('form.invalidNumber'));
      return;
    }
    const finalSlug = slug.trim().toLowerCase() || slugify(name.en || name.ru) || `product-${Date.now()}`;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(finalSlug)) {
      setError(t('form.slugHint'));
      return;
    }
    for (const color of colors) {
      if (!/^#[0-9a-fA-F]{6}$/.test(color.hex.trim())) {
        setError(t('form.invalidHex'));
        return;
      }
    }
    const cleanColors: ProductColor[] = colors
      .filter((color) => localize(color.name, language).trim())
      .map((color) => ({ name: color.name, hex: color.hex.trim() }));
    const cleanOptions = options.filter((option) => localize(option, language).trim());

    const product: Product = {
      id: existing?.id ?? newId(),
      categoryId,
      slug: finalSlug,
      name,
      description,
      images,
      materialIds,
      colors: cleanColors,
      widthCm: w,
      heightCm: h,
      depthCm: d,
      startingPrice: Math.round(priceNum * 100) / 100,
      customizationOptions: cleanOptions,
      isFeatured: featured,
      isPopular: popular,
      isActive: active,
      discountPercent: Math.round(discountNum),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };

    setSaving(true);
    try {
      await repo.saveProduct(product);
      await refresh();
      notify(t('form.saved'));
      router.back();
    } catch (caught) {
      if (caught instanceof RepoError && caught.code === 'not_authorized') setError(t('admin.notAuthorized'));
      else if (caught instanceof RepoError && caught.code === '23505') setError(t('form.slugHint'));
      else setError(t('common.errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!existing || !repo) return;
    setDeleting(true);
    try {
      await repo.deleteProduct(existing.id);
      await refresh();
      notify(t('common.deleted'));
      setDeleteOpen(false);
      router.back();
    } catch (caught) {
      if (caught instanceof RepoError && caught.code === 'not_authorized') notify(t('admin.notAuthorized'), 'error');
      else notify(t('common.errorGeneric'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const title = existing ? t('form.editProduct') : t('form.newProduct');

  return (
    <AdminGuard title={title}>
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={48}>
        <PageHeader title={title} onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/products'))} />

        {id && !existing ? (
          <EmptyState
            icon="cube-outline"
            title={t('common.notFound')}
            actionLabel={t('admin.products')}
            onAction={() => router.replace('/admin/products')}
          />
        ) : (
          <>
            <GlassSurface contentStyle={styles.card}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('form.name')}</Text>
              <LocalizedField label={t('form.name')} value={name} onChange={setName} required />
              <LocalizedField label={t('form.description')} value={description} onChange={setDescription} multiline />
            </GlassSurface>

            <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('order.projectSection')}</Text>
              {data.categories.length === 0 ? (
                <InlineNotice icon="alert-circle-outline" text={t('form.required')} tone="warning" />
              ) : (
                <SelectField label={t('form.category')} value={categoryId} options={categoryOptions} onChange={setCategoryId} placeholder={t('common.select')} />
              )}
              <TextField label={t('form.slug')} value={slug} onChangeText={setSlug} hint={t('form.slugHint')} autoCapitalize="none" placeholder="shkaf-... " />
              <View style={styles.tripleRow}>
                <TextField label={t('builder.width')} value={width} onChangeText={setWidth} keyboardType="decimal-pad" placeholder="0" required />
                <TextField label={t('builder.height')} value={height} onChangeText={setHeight} keyboardType="decimal-pad" placeholder="0" required />
                <TextField label={t('builder.depth')} value={depth} onChangeText={setDepth} keyboardType="decimal-pad" placeholder="0" required />
              </View>
            </GlassSurface>

            <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('form.images')}</Text>
              {images.length === 0 ? (
                <InlineNotice icon="image-outline" text={t('form.noImages')} tone="warning" />
              ) : (
                <View style={styles.imagesGrid}>
                  {images.map((uri, index) => (
                    <View key={`${uri.slice(0, 48)}-${index}`} style={styles.imageItem}>
                      <Photo uri={uri} style={styles.imageThumb} />
                      <PressableScale
                        onPress={() => setImages((previous) => previous.filter((_, i) => i !== index))}
                        accessibilityLabel={t('common.remove')}
                        style={[styles.imageRemove, { backgroundColor: theme.danger }]}
                      >
                        <Ionicons name="close" size={14} color="#FFFFFF" />
                      </PressableScale>
                    </View>
                  ))}
                </View>
              )}
              <TextField label={t('form.imageUrl')} value={imageUrl} onChangeText={setImageUrl} placeholder={t('form.imageUrlPlaceholder')} autoCapitalize="none" autoCorrect={false} />
              <View style={styles.imageActions}>
                <GlassButton label={t('form.addImage')} icon="link-outline" size="sm" variant="glass" onPress={addImageUrl} style={{ flexGrow: 1 }} />
                <GlassButton label={uploading ? t('common.uploading') : t('form.pickImage')} icon="cloud-upload-outline" size="sm" variant="glass" onPress={pickAndUpload} loading={uploading} disabled={uploading} style={{ flexGrow: 1 }} />
              </View>
              <Text style={[styles.hint, { color: theme.textTertiary }]}>{t('common.photoHint')}</Text>
            </GlassSurface>

            <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('order.financeSection')}</Text>
              <View style={styles.tripleRow}>
                <TextField label={t('form.price')} value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0" required containerStyle={{ flex: 1.4 }} />
                <TextField label={t('form.discount')} value={discount} onChangeText={setDiscount} keyboardType="number-pad" placeholder="0" hint={t('form.discountHint')} />
              </View>
              <ToggleRow label={t('form.featured')} value={featured} onValueChange={setFeatured} />
              <ToggleRow label={t('form.popular')} value={popular} onValueChange={setPopular} />
              <ToggleRow label={t('form.active')} value={active} onValueChange={setActive} />
            </GlassSurface>

            <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('form.materials')}</Text>
              {data.materials.length === 0 ? (
                <InlineNotice icon="alert-circle-outline" text={t('form.noMaterials')} tone="warning" />
              ) : (
                <View style={styles.chips}>
                  {data.materials.map((material) => {
                    const selected = materialIds.includes(material.id);
                    return (
                      <Chip
                        key={material.id}
                        label={`${localize(material.name, language)}${material.isActive ? '' : ` (${t('materials.active')}: ${t('common.no')})`}`}
                        selected={selected}
                        onPress={() => setMaterialIds((previous) => (selected ? previous.filter((item) => item !== material.id) : [...previous, material.id]))}
                        icon={selected ? 'checkmark-circle' : 'ellipse-outline'}
                      />
                    );
                  })}
                </View>
              )}
            </GlassSurface>

            <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('form.colors')}</Text>
              {colors.map((color, index) => (
                <View key={index} style={styles.colorRow}>
                  <ColorSwatch color={/^#[0-9a-fA-F]{6}$/.test(color.hex) ? color.hex : '#CCCCCC'} size={28} />
                  <TextField value={color.name[language] ?? ''} onChangeText={(value) => updateColor(index, { name: value })} placeholder={t('form.colorName')} containerStyle={{ flex: 1.3 }} />
                  <TextField value={color.hex} onChangeText={(value) => updateColor(index, { hex: value })} placeholder={t('form.colorHex')} autoCapitalize="characters" containerStyle={{ width: 96, flex: 0 }} />
                  <GlassButton label="" icon="trash-outline" variant="ghost" size="sm" onPress={() => setColors((previous) => previous.filter((_, i) => i !== index))} accessibilityLabel={t('common.remove')} />
                </View>
              ))}
              <GlassButton label={t('form.addColor')} icon="add-circle-outline" variant="glass" size="sm" onPress={() => setColors((previous) => [...previous, { name: emptyText(), hex: '#C8A27A' }])} />
            </GlassSurface>

            <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('form.customization')}</Text>
              {options.map((option, index) => (
                <View key={index} style={styles.optionRow}>
                  <TextField value={option[language] ?? ''} onChangeText={(value) => updateOption(index, value)} placeholder={t('form.customizationPlaceholder')} containerStyle={{ flex: 1 }} />
                  <GlassButton label="" icon="trash-outline" variant="ghost" size="sm" onPress={() => setOptions((previous) => previous.filter((_, i) => i !== index))} accessibilityLabel={t('common.remove')} />
                </View>
              ))}
              <GlassButton label={t('form.addOption')} icon="add-circle-outline" variant="glass" size="sm" onPress={() => setOptions((previous) => [...previous, emptyText()])} />
            </GlassSurface>

            {error ? <InlineNotice icon="alert-circle-outline" text={error} tone="error" /> : null}

            <GlassButton label={t('common.save')} icon="checkmark-circle-outline" size="lg" onPress={save} loading={saving} disabled={saving || uploading} fullWidth style={{ marginTop: spacing.md }} />

            {existing ? (
              <GlassButton label={t('common.delete')} icon="trash-outline" variant="danger" onPress={() => setDeleteOpen(true)} disabled={saving} fullWidth style={{ marginTop: spacing.sm }} />
            ) : null}
          </>
        )}

        <ConfirmModal
          visible={deleteOpen}
          title={t('common.delete')}
          message={existing ? t('form.deleteConfirm', { name: localize(existing.name, language) || existing.slug }) : undefined}
          confirmLabel={t('common.delete')}
          destructive
          busy={deleting}
          onCancel={() => setDeleteOpen(false)}
          onConfirm={confirmDelete}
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
  tripleRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  imagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  imageItem: {
    width: 92,
    height: 92,
  },
  imageThumb: {
    width: 92,
    height: 92,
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
  imageActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
});
