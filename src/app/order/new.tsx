import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SelectField, TextField, type SelectOption } from '@/components/ui/Form';
import { GlassButton, GlassSurface } from '@/components/ui/Glass';
import { EmptyState, InlineNotice, PageHeader, Screen } from '@/components/ui/Layout';
import { useApp } from '@/context/AppContext';
import { fonts, spacing } from '@/theme';
import type { OrderMeasurements } from '@/types';
import { localize } from '@/utils/text';

const num = (value: string): number => {
  const parsed = Number(value.replace(',', '.').trim());
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function NewOrderScreen() {
  const { theme, t, language, data, user, isStaff, repo, refresh, notify } = useApp();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [depth, setDepth] = useState('');
  const [estimatedPrice, setEstimatedPrice] = useState('');
  const [comments, setComments] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const categoryOptions: SelectOption[] = useMemo(
    () => [{ value: '', label: t('common.notSpecified') }, ...data.categories.map((item) => ({ value: item.id, label: localize(item.name, language) }))],
    [data.categories, language, t],
  );

  if (!user) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={28}>
        <PageHeader title={t('orders.newOrder')} />
        <EmptyState
          icon="lock-closed-outline"
          title={t('auth.needAccount')}
          text={t('auth.needAccountText')}
          actionLabel={t('auth.signIn')}
          onAction={() => router.push({ pathname: '/sign-in', params: { next: '/orders' } })}
        />
      </Screen>
    );
  }

  if (!isStaff) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={28}>
        <PageHeader title={t('orders.newOrder')} />
        <EmptyState icon="lock-closed-outline" title={t('admin.accessDenied')} text={t('admin.accessDeniedText')} actionLabel={t('orders.title')} onAction={() => router.replace('/orders')} />
      </Screen>
    );
  }

  const submit = async () => {
    if (!repo) return;
    setError(null);
    if (!customerName.trim() || !customerPhone.trim() || !description.trim()) {
      setError(t('common.requiredFields'));
      return;
    }
    let price: number | null = null;
    if (estimatedPrice.trim()) {
      const parsed = Number(estimatedPrice.replace(',', '.').trim());
      if (!Number.isFinite(parsed) || parsed < 0) {
        setError(t('order.invalidAmount'));
        return;
      }
      price = Math.round(parsed * 100) / 100;
    }
    let measurements: OrderMeasurements | null = null;
    if (width.trim() || height.trim() || depth.trim()) {
      const w = num(width);
      const h = num(height);
      const d = num(depth);
      if (w <= 0 || h <= 0 || d <= 0) {
        setError(t('common.requiredFields'));
        return;
      }
      measurements = { widthCm: w, heightCm: h, depthCm: d };
    }
    setSaving(true);
    try {
      const order = await repo.createOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        description: description.trim(),
        categoryId: categoryId || null,
        measurements,
        estimatedPrice: price,
        source: 'manual',
        comments: comments.trim(),
      });
      await refresh();
      notify(t('order.created'));
      router.replace({ pathname: '/order/[id]', params: { id: order.id } });
    } catch {
      setError(t('common.errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={40}>
      <PageHeader title={t('orders.newOrder')} subtitle={t('order.source.manual')} />

      <GlassSurface contentStyle={styles.card}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('order.clientSection')}</Text>
        <TextField label={t('order.customer')} value={customerName} onChangeText={setCustomerName} placeholder={t('auth.namePlaceholder')} autoCapitalize="words" required />
        <TextField label={t('order.phone')} value={customerPhone} onChangeText={setCustomerPhone} placeholder={t('auth.phonePlaceholder')} keyboardType="phone-pad" required />
        <TextField label={t('order.address')} value={customerAddress} onChangeText={setCustomerAddress} placeholder={t('auth.addressPlaceholder')} />
      </GlassSurface>

      <GlassSurface style={styles.card} contentStyle={styles.card}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('order.projectSection')}</Text>
        <TextField label={t('order.description')} value={description} onChangeText={setDescription} placeholder={t('builder.requirementsPlaceholder')} multiline required maxLength={600} />
        <SelectField label={t('form.category')} value={categoryId} options={categoryOptions} onChange={setCategoryId} />
        <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>{t('order.measurements')}</Text>
        <View style={styles.tripleRow}>
          <TextField label={t('builder.width')} value={width} onChangeText={setWidth} keyboardType="decimal-pad" placeholder="0" />
          <TextField label={t('builder.height')} value={height} onChangeText={setHeight} keyboardType="decimal-pad" placeholder="0" />
          <TextField label={t('builder.depth')} value={depth} onChangeText={setDepth} keyboardType="decimal-pad" placeholder="0" />
        </View>
      </GlassSurface>

      <GlassSurface style={styles.card} contentStyle={styles.card}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('order.financeSection')}</Text>
        <TextField label={t('order.estimatedPrice')} value={estimatedPrice} onChangeText={setEstimatedPrice} keyboardType="decimal-pad" placeholder="0" optionalLabel={t('common.optional')} />
        <TextField label={t('order.comments')} value={comments} onChangeText={setComments} multiline optionalLabel={t('common.optional')} />
        {error ? <InlineNotice icon="alert-circle-outline" text={error} tone="error" /> : null}
        <GlassButton label={t('orders.newOrder')} icon="checkmark-circle-outline" onPress={submit} loading={saving} disabled={saving} fullWidth size="lg" />
      </GlassSurface>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.md,
    padding: 18,
    gap: 13,
  },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    letterSpacing: -0.35,
  },
  fieldLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    lineHeight: 17,
  },
  tripleRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
});
