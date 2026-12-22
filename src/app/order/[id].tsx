import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import { ReviewCard, StatusBadge } from '@/components/domain/Orders';
import { SelectField, TextField, type SelectOption } from '@/components/ui/Form';
import { Badge, GlassButton, GlassSurface, PressableScale } from '@/components/ui/Glass';
import { EmptyState, InlineNotice, PageHeader, Screen } from '@/components/ui/Layout';
import { Photo } from '@/components/ui/Media';
import { ConfirmModal, DialogShell } from '@/components/ui/Modal';
import { useApp } from '@/context/AppContext';
import { buildDocumentHtml, type PdfRow } from '@/features/calculator/pdf';
import { RepoError } from '@/data/repository';
import { statusKey, type TranslationKey } from '@/i18n';
import { fonts, spacing } from '@/theme';
import {
  ORDER_STATUSES,
  type Order,
  type OrderMeasurements,
  type OrderPatch,
  type OrderStatus,
  type PaymentMethod,
  type Review,
} from '@/types';
import { formatDate, formatMoney, fromDateInput, orderBalance, orderPaid, orderTotal, toDateInput } from '@/utils/format';
import { exportHtmlToPdf, shareTextMessage } from '@/utils/share';
import { localize } from '@/utils/text';

const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'card', 'transfer'];
const methodKey = (method: PaymentMethod): TranslationKey => `method.${method}` as TranslationKey;
const sourceKey = (source: Order['source']): TranslationKey => `order.source.${source}` as TranslationKey;

function isValidDateInput(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime());
}

function parseMoney(value: string): number | null | 'invalid' {
  const trimmed = value.trim().replace(',', '.');
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return 'invalid';
  return Math.round(parsed * 100) / 100;
}

export default function OrderDetailScreen() {
  const params = useLocalSearchParams<{ id: string; created?: string }>();
  const orderId = Array.isArray(params.id) ? params.id[0] : params.id;
  const created = params.created === '1';
  const { theme, t, language, data, user, isStaff, isAdmin, repo, refresh, refreshing, notify } = useApp();

  const order = useMemo(() => data.orders.find((item) => item.id === orderId) ?? null, [data.orders, orderId]);
  const isOwner = Boolean(user && order && order.profileId === user.id);

  const [busy, setBusy] = useState<string | null>(null);

  // Edit dialog state
  const [editOpen, setEditOpen] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [eName, setEName] = useState('');
  const [ePhone, setEPhone] = useState('');
  const [eAddress, setEAddress] = useState('');
  const [eDescription, setEDescription] = useState('');
  const [eWidth, setEWidth] = useState('');
  const [eHeight, setEHeight] = useState('');
  const [eDepth, setEDepth] = useState('');
  const [eEstimated, setEEstimated] = useState('');
  const [eFinal, setEFinal] = useState('');
  const [eDeadline, setEDeadline] = useState('');
  const [eInstall, setEInstall] = useState('');
  const [eMaster, setEMaster] = useState('');
  const [eComments, setEComments] = useState('');

  // Payment dialog state
  const [payOpen, setPayOpen] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [paySaving, setPaySaving] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payNote, setPayNote] = useState('');

  const [deleteOpen, setDeleteOpen] = useState(false);

  // Review state (customer, completed order)
  const [existingReviews, setExistingReviews] = useState<Review[]>([]);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSaving, setReviewSaving] = useState(false);

  const canReview = Boolean(isOwner && order && order.status === 'completed');
  const orderReviews = useMemo(() => existingReviews.filter((review) => review.orderId === order?.id), [existingReviews, order?.id]);

  useEffect(() => {
    let cancelled = false;
    if (!repo || !order || !user || !canReview) return;
    repo
      .getReviewsForOrder(order.id)
      .then((list) => {
        if (!cancelled) setExistingReviews(list);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [repo, order, user, canReview]);

  const statusOptions: SelectOption[] = useMemo(
    () => ORDER_STATUSES.map((status) => ({ value: status, label: t(statusKey(status)) })),
    [t],
  );
  const methodOptions: SelectOption[] = useMemo(
    () => PAYMENT_METHODS.map((method) => ({ value: method, label: t(methodKey(method)) })),
    [t],
  );
  const masterOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: t('order.noMaster') },
      ...data.masters.map((master) => ({ value: master.id, label: master.name, subtitle: localize(master.specialization, language) })),
    ],
    [data.masters, language, t],
  );

  const localizedAccessories = (ids: string[]): string =>
    ids
      .map((id) => {
        const accessory = data.calculatorConfig.accessories.find((item) => item.id === id);
        return accessory ? localize(accessory.name, language) : id;
      })
      .join(', ');

  const openEdit = () => {
    if (!order) return;
    setEName(order.customerName);
    setEPhone(order.customerPhone);
    setEAddress(order.customerAddress);
    setEDescription(order.description);
    setEWidth(order.measurements ? String(order.measurements.widthCm) : '');
    setEHeight(order.measurements ? String(order.measurements.heightCm) : '');
    setEDepth(order.measurements ? String(order.measurements.depthCm) : '');
    setEEstimated(order.estimatedPrice !== null ? String(order.estimatedPrice) : '');
    setEFinal(order.finalPrice !== null ? String(order.finalPrice) : '');
    setEDeadline(toDateInput(order.productionDeadline));
    setEInstall(toDateInput(order.installationDate));
    setEMaster(order.assignedMasterId ?? '');
    setEComments(order.comments);
    setEditError(null);
    setEditOpen(true);
  };

  const saveEdit = async () => {
    if (!order || !repo) return;
    if (!eName.trim() || !ePhone.trim() || !eDescription.trim()) {
      setEditError(t('common.requiredFields'));
      return;
    }
    const estimated = parseMoney(eEstimated);
    const final = parseMoney(eFinal);
    if (estimated === 'invalid' || final === 'invalid') {
      setEditError(t('order.invalidAmount'));
      return;
    }
    const deadlineText = eDeadline.trim();
    const installText = eInstall.trim();
    if ((deadlineText && !isValidDateInput(deadlineText)) || (installText && !isValidDateInput(installText))) {
      setEditError(t('order.invalidDate'));
      return;
    }
    let measurements: OrderMeasurements | null = null;
    if (eWidth.trim() || eHeight.trim() || eDepth.trim()) {
      const w = Number(eWidth.replace(',', '.'));
      const h = Number(eHeight.replace(',', '.'));
      const d = Number(eDepth.replace(',', '.'));
      if (![w, h, d].every((value) => Number.isFinite(value) && value > 0)) {
        setEditError(t('common.requiredFields'));
        return;
      }
      measurements = { widthCm: w, heightCm: h, depthCm: d };
    }
    const patch: OrderPatch = {
      customerName: eName.trim(),
      customerPhone: ePhone.trim(),
      customerAddress: eAddress.trim(),
      description: eDescription.trim(),
      measurements,
      estimatedPrice: estimated,
      finalPrice: final,
      productionDeadline: deadlineText ? fromDateInput(deadlineText) : null,
      installationDate: installText ? fromDateInput(installText) : null,
      assignedMasterId: eMaster || null,
      comments: eComments.trim(),
    };
    setSavingEdit(true);
    setEditError(null);
    try {
      await repo.updateOrder(order.id, patch);
      await refresh();
      setEditOpen(false);
      notify(t('order.saved'));
    } catch (error) {
      if (error instanceof RepoError && error.code === 'invalid_amount') setEditError(t('order.invalidAmount'));
      else setEditError(t('common.errorGeneric'));
    } finally {
      setSavingEdit(false);
    }
  };

  const changeStatus = async (next: OrderStatus) => {
    if (!order || !repo || next === order.status) return;
    setBusy('status');
    try {
      await repo.updateOrder(order.id, { status: next });
      await refresh();
      notify(t('order.saved'));
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const openPayment = () => {
    if (!order) return;
    if (order.finalPrice === null) {
      notify(t('order.setFinalFirst'), 'error');
      return;
    }
    const balance = orderBalance(order);
    setPayAmount(balance && balance > 0 ? String(Math.round(balance)) : '');
    setPayMethod('cash');
    setPayNote('');
    setPayError(null);
    setPayOpen(true);
  };

  const savePayment = async () => {
    if (!order || !repo) return;
    const amount = parseMoney(payAmount);
    if (amount === 'invalid' || amount === null || amount <= 0) {
      setPayError(t('order.invalidAmount'));
      return;
    }
    setPaySaving(true);
    setPayError(null);
    try {
      await repo.addPayment(order.id, { amount, method: payMethod, note: payNote });
      await refresh();
      setPayOpen(false);
      notify(t('order.paymentAdded'));
    } catch (error) {
      const code = error instanceof RepoError ? error.code : '';
      if (code === 'payment_exceeds') setPayError(t('order.paymentExceeds'));
      else if (code === 'final_price_required') setPayError(t('order.setFinalFirst'));
      else if (code === 'invalid_amount') setPayError(t('order.invalidAmount'));
      else setPayError(t('common.errorGeneric'));
    } finally {
      setPaySaving(false);
    }
  };

  const remindPayment = async () => {
    if (!order || !repo) return;
    setBusy('remind');
    try {
      await repo.sendPaymentReminder(order.id);
      notify(t('order.reminderSent'));
    } catch (error) {
      if (error instanceof RepoError && error.code === 'no_customer_account') notify(t('order.noCustomerAccount'), 'error');
      else notify(t('common.errorGeneric'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const deleteOrder = async () => {
    if (!order || !repo) return;
    setBusy('delete');
    try {
      await repo.deleteOrder(order.id);
      await refresh();
      notify(t('common.deleted'));
      setDeleteOpen(false);
      router.replace('/orders');
    } catch (error) {
      if (error instanceof RepoError && error.code === 'not_authorized') notify(t('admin.notAuthorized'), 'error');
      else notify(t('common.errorGeneric'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const submitReview = async () => {
    if (!order || !repo) return;
    if (reviewRating < 1 || reviewRating > 5) {
      setReviewError(t('review.ratingRequired'));
      return;
    }
    if (reviewText.trim().length < 10) {
      setReviewError(t('review.minLength'));
      return;
    }
    setReviewSaving(true);
    setReviewError(null);
    try {
      const createdReview = await repo.submitReview({ orderId: order.id, rating: reviewRating, text: reviewText.trim() });
      setExistingReviews((previous) => [...previous.filter((item) => item.id !== createdReview.id), createdReview]);
      setReviewText('');
      setReviewRating(0);
      notify(t('review.thanks'));
    } catch (error) {
      if (error instanceof RepoError && error.code === 'review_exists') {
        notify(t('review.exists'), 'error');
        repo.getReviewsForOrder(order.id).then(setExistingReviews).catch(() => undefined);
      } else {
        setReviewError(t('common.errorGeneric'));
      }
    } finally {
      setReviewSaving(false);
    }
  };

  const exportPdf = async () => {
    if (!order) return;
    setBusy('pdf');
    try {
      const specs = order.specs;
      const total = orderTotal(order);
      const paid = orderPaid(order);
      const balance = orderBalance(order);
      const master = data.masters.find((item) => item.id === order.assignedMasterId);
      const tier = specs?.hardwareTierId ? data.calculatorConfig.hardwareTiers.find((item) => item.id === specs.hardwareTierId) : undefined;

      const clientRows: PdfRow[] = [
        { label: t('order.customer'), value: order.customerName },
        { label: t('order.phone'), value: order.customerPhone || '—' },
        { label: t('order.address'), value: order.customerAddress || '—' },
      ];
      const projectRows: PdfRow[] = [{ label: t('order.description'), value: order.description }];
      if (order.measurements) {
        projectRows.push({
          label: t('order.measurements'),
          value: `${order.measurements.widthCm} × ${order.measurements.heightCm} × ${order.measurements.depthCm} ${t('unit.cm')}`,
        });
      }
      if (specs?.productName) projectRows.push({ label: t('order.projectSection'), value: specs.productName });
      if (specs?.materialName) projectRows.push({ label: t('order.materials'), value: specs.materialName });
      if (specs?.color) projectRows.push({ label: t('order.color'), value: specs.color });
      if (tier) projectRows.push({ label: t('calc.hardware'), value: localize(tier.name, language) });
      if (specs?.accessories?.length) projectRows.push({ label: t('order.accessories'), value: localizedAccessories(specs.accessories) });
      if (specs?.requirements) projectRows.push({ label: t('order.requirements'), value: specs.requirements });
      if (specs?.comment) projectRows.push({ label: t('order.comments'), value: specs.comment });
      if (order.comments) projectRows.push({ label: t('order.comments'), value: order.comments });

      const financeRows: PdfRow[] = [
        { label: order.finalPrice !== null ? t('order.finalPrice') : t('order.estimatedPrice'), value: formatMoney(total, language), strong: true },
        { label: t('order.paid'), value: formatMoney(paid, language) },
        { label: t('order.balance'), value: formatMoney(balance, language), strong: true },
        ...order.payments.map((payment, index) => ({
          label: `${t('order.payments')} ${index + 1} · ${t(methodKey(payment.method))} · ${formatDate(payment.paidAt, language, true)}${payment.note ? ` · ${payment.note}` : ''}`,
          value: formatMoney(payment.amount, language),
        })),
      ];
      const processRows: PdfRow[] = [
        { label: t('order.currentStatus'), value: t(statusKey(order.status)) },
        { label: t('order.source'), value: t(sourceKey(order.source)) },
        { label: t('order.assignedMaster'), value: master ? master.name : t('order.noMaster') },
        { label: t('order.deadline'), value: formatDate(order.productionDeadline, language) },
        { label: t('order.installDate'), value: formatDate(order.installationDate, language) },
        { label: t('order.createdAt'), value: formatDate(order.createdAt, language) },
      ];

      const html = buildDocumentHtml({
        brand: data.settings.brandName || t('app.brand'),
        title: t('order.title', { number: order.orderNumber }),
        subtitle: order.description,
        meta: `${t(sourceKey(order.source))} · ${formatDate(order.createdAt, language)}`,
        sections: [
          { title: t('order.clientSection'), rows: clientRows },
          { title: t('order.projectSection'), rows: projectRows },
          { title: t('order.financeSection'), rows: financeRows },
          { title: t('order.processSection'), rows: processRows },
        ],
        footer: `MEbelON · ${data.settings.brandName || t('app.brand')} · ${data.settings.city}`,
      });
      const status = await exportHtmlToPdf(html);
      if (status === 'unavailable') notify(t('common.errorGeneric'), 'error');
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const shareOrder = async () => {
    if (!order) return;
    setBusy('share');
    try {
      const total = orderTotal(order);
      const balance = orderBalance(order);
      const message = [
        t('order.title', { number: order.orderNumber }),
        order.description,
        `${t('order.currentStatus')}: ${t(statusKey(order.status))}`,
        `${order.finalPrice !== null ? t('order.finalPrice') : t('order.estimatedPrice')}: ${formatMoney(total, language)}`,
        `${t('order.balance')}: ${formatMoney(balance, language)}`,
        `${t('order.deadline')}: ${formatDate(order.productionDeadline, language)}`,
      ].join('\n');
      const status = await shareTextMessage(t('order.title', { number: order.orderNumber }), message);
      if (status === 'copied') notify(t('common.copied'));
      else if (status === 'unavailable') notify(t('common.errorGeneric'), 'error');
    } catch {
      notify(t('common.errorGeneric'), 'error');
    } finally {
      setBusy(null);
    }
  };

  if (!user) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={28}>
        <PageHeader title={t('orders.title')} />
        <EmptyState
          icon="lock-closed-outline"
          title={t('auth.needAccount')}
          text={t('order.notFoundText')}
          actionLabel={t('auth.signIn')}
          onAction={() => router.push({ pathname: '/sign-in', params: { next: `/order/${orderId ?? ''}` } })}
        />
      </Screen>
    );
  }

  if (!order || (!isStaff && !isOwner)) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={28}>
        <PageHeader title={t('orders.title')} />
        <EmptyState icon="receipt-outline" title={t('order.notFound')} text={t('order.notFoundText')} actionLabel={t('orders.title')} onAction={() => router.replace('/orders')} />
      </Screen>
    );
  }

  const specs = order.specs;
  const total = orderTotal(order);
  const paid = orderPaid(order);
  const balance = orderBalance(order);
  const progress = Math.min(1, Math.max(0, ORDER_STATUSES.indexOf(order.status) / (ORDER_STATUSES.length - 1)));
  const financeProgress = total && total > 0 ? Math.min(1, paid / total) : 0;
  const master = data.masters.find((item) => item.id === order.assignedMasterId);
  const hardwareTier = specs?.hardwareTierId ? data.calculatorConfig.hardwareTiers.find((item) => item.id === specs.hardwareTierId) : undefined;

  const infoRow = (label: string, value: string, strong = false) => (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: theme.text }, strong && { fontFamily: fonts.bold, fontSize: 15 }]}>{value}</Text>
    </View>
  );

  return (
    <Screen
      edges={['top', 'bottom', 'left', 'right']}
      bottomPadding={40}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.primary} colors={[theme.primary]} />}
    >
      <PageHeader
        title={t('order.title', { number: order.orderNumber })}
        subtitle={t('order.createdAt') + ': ' + formatDate(order.createdAt, language)}
        right={isStaff ? <GlassButton label={t('common.edit')} icon="create-outline" size="sm" variant="glass" onPress={openEdit} /> : undefined}
      />

      {created ? <InlineNotice icon="checkmark-circle-outline" text={t('builder.successText', { number: order.orderNumber })} tone="success" /> : null}

      {/* Status & quick actions */}
      <GlassSurface style={styles.card} elevated contentStyle={styles.cardContent}>
        <View style={styles.statusTop}>
          <Text style={[styles.orderNumber, { color: theme.primary }]}>{order.orderNumber}</Text>
          <StatusBadge status={order.status} />
        </View>
        <Text style={[styles.headline, { color: theme.text }]}>{order.description}</Text>
        <View style={{ gap: 6 }}>
          <View style={styles.progressLabels}>
            <Text style={[styles.smallMuted, { color: theme.textSecondary }]}>{t('order.currentStatus')}</Text>
            <Text style={[styles.smallStrong, { color: theme.text }]}>{t(statusKey(order.status))}</Text>
          </View>
          <View style={[styles.track, { backgroundColor: theme.skeleton }]}>
            <View style={[styles.trackFill, { backgroundColor: theme.primary, width: `${Math.round(progress * 100)}%` }]} />
          </View>
        </View>
        <View style={styles.actionRow}>
          <GlassButton label={t('calc.pdf')} icon="document-text-outline" size="sm" variant="glass" onPress={exportPdf} loading={busy === 'pdf'} disabled={Boolean(busy)} style={{ flexGrow: 1 }} />
          <GlassButton label={t('calc.share')} icon="share-outline" size="sm" variant="glass" onPress={shareOrder} loading={busy === 'share'} disabled={Boolean(busy)} style={{ flexGrow: 1 }} />
          {isStaff ? (
            <GlassButton
              label={t('order.addPayment')}
              icon="cash-outline"
              size="sm"
              variant="glass"
              onPress={openPayment}
              disabled={Boolean(busy) || order.finalPrice === null}
              style={{ flexGrow: 1 }}
            />
          ) : null}
        </View>
      </GlassSurface>

      {/* Staff: status control */}
      {isStaff ? (
        <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('order.processSection')}</Text>
          <SelectField label={t('order.changeStatus')} value={order.status} options={statusOptions} onChange={(value) => changeStatus(value as OrderStatus)} disabled={busy === 'status'} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Badge icon="git-branch-outline" label={`${t('order.source')}: ${t(sourceKey(order.source))}`} tone="info" />
            <Badge icon="construct-outline" label={`${t('order.assignedMaster')}: ${master ? master.name : t('order.noMaster')}`} tone="secondary" />
          </View>
        </GlassSurface>
      ) : null}

      {/* Client */}
      <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('order.clientSection')}</Text>
        {infoRow(t('order.customer'), order.customerName)}
        {infoRow(t('order.phone'), order.customerPhone || '—')}
        {infoRow(t('order.address'), order.customerAddress || '—')}
      </GlassSurface>

      {/* Project */}
      <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('order.projectSection')}</Text>
        {order.measurements
          ? infoRow(
              t('order.measurements'),
              `${order.measurements.widthCm} × ${order.measurements.heightCm} × ${order.measurements.depthCm} ${t('unit.cm')}`,
            )
          : null}
        {specs?.productName ? infoRow(t('order.projectSection'), specs.productName) : null}
        {specs?.materialName ? infoRow(t('order.materials'), specs.materialName) : null}
        {specs?.color ? infoRow(t('order.color'), specs.color) : null}
        {hardwareTier ? infoRow(t('calc.hardware'), localize(hardwareTier.name, language)) : null}
        {specs?.accessories && specs.accessories.length > 0 ? infoRow(t('order.accessories'), localizedAccessories(specs.accessories)) : null}
        {specs?.requirements ? (
          <View style={{ gap: 4 }}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{t('order.requirements')}</Text>
            <Text style={[styles.bodyText, { color: theme.text }]}>{specs.requirements}</Text>
          </View>
        ) : null}
        {specs?.comment ? (
          <View style={{ gap: 4 }}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{t('order.comments')}</Text>
            <Text style={[styles.bodyText, { color: theme.text }]}>{specs.comment}</Text>
          </View>
        ) : null}
        {order.comments ? (
          <View style={{ gap: 4 }}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{t('order.comments')}</Text>
            <Text style={[styles.bodyText, { color: theme.text }]}>{order.comments}</Text>
          </View>
        ) : null}

        {order.attachments.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{t('order.attachments')}</Text>
            <View style={styles.attachments}>
              {order.attachments.map((uri, index) => (
                <Photo key={`${uri.slice(0, 40)}-${index}`} uri={uri} style={styles.attachment} />
              ))}
            </View>
          </View>
        ) : null}

        <View style={[styles.divider, { backgroundColor: theme.divider }]} />
        {infoRow(t('order.source'), t(sourceKey(order.source)))}
        {infoRow(t('order.createdAt'), formatDate(order.createdAt, language, true))}
        {isStaff ? infoRow(t('order.assignedMaster'), master ? master.name : t('order.noMaster')) : null}
      </GlassSurface>

      {/* Finance */}
      <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('order.financeSection')}</Text>
        <View style={styles.moneyGrid}>
          <View style={[styles.moneyTile, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
            <Text style={[styles.moneyLabel, { color: theme.textTertiary }]}>{order.finalPrice !== null ? t('order.finalPrice') : t('order.estimatedPrice')}</Text>
            <Text style={[styles.moneyValue, { color: theme.text }]}>{formatMoney(total, language)}</Text>
          </View>
          <View style={[styles.moneyTile, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
            <Text style={[styles.moneyLabel, { color: theme.textTertiary }]}>{t('order.paid')}</Text>
            <Text style={[styles.moneyValue, { color: theme.success }]}>{formatMoney(paid, language)}</Text>
          </View>
          <View style={[styles.moneyTile, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
            <Text style={[styles.moneyLabel, { color: theme.textTertiary }]}>{t('order.balance')}</Text>
            <Text style={[styles.moneyValue, { color: balance && balance > 0 ? theme.danger : theme.success }]}>{balance === null ? '—' : formatMoney(balance, language)}</Text>
          </View>
        </View>
        <View style={[styles.track, { backgroundColor: theme.skeleton }]}>
          <View style={[styles.trackFill, { backgroundColor: theme.success, width: `${Math.round(financeProgress * 100)}%` }]} />
        </View>
        {order.finalPrice === null && isStaff ? <InlineNotice icon="information-circle-outline" text={t('order.setFinalFirst')} /> : null}

        <View style={{ gap: 8 }}>
          <Text style={[styles.subTitle, { color: theme.text }]}>{t('order.payments')}</Text>
          {order.payments.length === 0 ? (
            <Text style={[styles.bodyText, { color: theme.textSecondary }]}>{t('order.noPayments')}</Text>
          ) : (
            order.payments.map((payment, index) => (
              <View key={payment.id} style={[styles.paymentRow, { backgroundColor: theme.input, borderColor: theme.glassBorder }]}>
                <View style={[styles.paymentIcon, { backgroundColor: theme.successSoft }]}>
                  <Ionicons name="cash-outline" size={17} color={theme.success} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.paymentAmount, { color: theme.text }]}>{formatMoney(payment.amount, language)}</Text>
                  <Text style={[styles.paymentMeta, { color: theme.textSecondary }]}>
                    {index + 1} · {t(methodKey(payment.method))} · {formatDate(payment.paidAt, language, true)}
                  </Text>
                  {payment.note ? <Text style={[styles.paymentMeta, { color: theme.textSecondary }]}>{payment.note}</Text> : null}
                </View>
              </View>
            ))
          )}
        </View>

        {isStaff ? (
          <View style={styles.actionRow}>
            <GlassButton label={t('order.addPayment')} icon="add-circle-outline" onPress={openPayment} disabled={Boolean(busy) || order.finalPrice === null} style={{ flexGrow: 1 }} />
            {balance !== null && balance > 0 ? (
              <GlassButton
                label={t('order.paymentReminder')}
                icon="notifications-outline"
                variant="glass"
                onPress={remindPayment}
                loading={busy === 'remind'}
                disabled={Boolean(busy)}
                style={{ flexGrow: 1 }}
              />
            ) : null}
          </View>
        ) : null}
      </GlassSurface>

      {/* Staff: edit & deadline info */}
      {isStaff ? (
        <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('order.processSection')}</Text>
            <GlassButton label={t('common.edit')} icon="create-outline" size="sm" variant="glass" onPress={openEdit} />
          </View>
          {infoRow(t('order.deadline'), formatDate(order.productionDeadline, language))}
          {infoRow(t('order.installDate'), formatDate(order.installationDate, language))}
          {infoRow(t('order.updatedAt'), formatDate(order.updatedAt, language, true))}
        </GlassSurface>
      ) : null}

      {/* History */}
      <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('order.history')}</Text>
        {order.history.length === 0 ? (
          <Text style={[styles.bodyText, { color: theme.textSecondary }]}>{t('order.historyEmpty')}</Text>
        ) : (
          <View style={{ gap: 0 }}>
            {[...order.history]
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .map((event, index, list) => (
                <View key={event.id} style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View style={[styles.timelineDot, { backgroundColor: index === 0 ? theme.primary : theme.borderStrong }]} />
                    {index < list.length - 1 ? <View style={[styles.timelineLine, { backgroundColor: theme.divider }]} /> : null}
                  </View>
                  <View style={{ flex: 1, paddingBottom: index < list.length - 1 ? 14 : 0, gap: 2 }}>
                    <Text style={[styles.timelineTitle, { color: theme.text }]}>
                      {event.fromStatus
                        ? t('order.statusHistoryItem', { from: t(statusKey(event.fromStatus)), to: t(statusKey(event.toStatus)) })
                        : t(statusKey(event.toStatus))}
                    </Text>
                    <Text style={[styles.timelineDate, { color: theme.textTertiary }]}>{formatDate(event.createdAt, language, true)}</Text>
                  </View>
                </View>
              ))}
          </View>
        )}
      </GlassSurface>

      {/* Customer review */}
      {canReview ? (
        <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('review.title')}</Text>
          {orderReviews.map((review) => (
            <ReviewCard key={review.id} review={review} showStatus />
          ))}
          {orderReviews.some((review) => review.status === 'pending') ? <InlineNotice icon="time-outline" text={t('review.pendingNote')} /> : null}
          {orderReviews.length === 0 ? (
            <>
              <View style={{ gap: 7 }}>
                <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{t('review.rating')}</Text>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <PressableScale key={star} onPress={() => { setReviewRating(star); setReviewError(null); }} accessibilityLabel={`${star}/5`} accessibilityState={{ selected: star <= reviewRating }}>
                      <Ionicons name={star <= reviewRating ? 'star' : 'star-outline'} size={32} color={star <= reviewRating ? '#C98B2B' : theme.textTertiary} />
                    </PressableScale>
                  ))}
                </View>
              </View>
              <TextField
                label={t('review.text')}
                value={reviewText}
                onChangeText={(value) => { setReviewText(value); if (reviewError) setReviewError(null); }}
                placeholder={t('review.placeholder')}
                multiline
                maxLength={1000}
              />
              <InlineNotice icon="shield-checkmark-outline" text={t('review.pendingNote')} />
              {reviewError ? <InlineNotice icon="alert-circle-outline" text={reviewError} tone="error" /> : null}
              <GlassButton label={reviewSaving ? t('review.submitting') : t('review.submit')} icon="star-outline" onPress={submitReview} loading={reviewSaving} disabled={reviewSaving} fullWidth />
            </>
          ) : null}
          {orderReviews.length > 0 && orderReviews.every((review) => review.status !== 'pending') ? <InlineNotice icon="checkmark-circle-outline" text={t('review.thanks')} tone="success" /> : null}
        </GlassSurface>
      ) : null}

      {/* Admin danger zone */}
      {isAdmin ? (
        <GlassSurface style={styles.card} contentStyle={styles.cardContent}>
          <Text style={[styles.sectionTitle, { color: theme.danger }]}>{t('order.delete')}</Text>
          <GlassButton label={t('order.delete')} icon="trash-outline" variant="danger" onPress={() => setDeleteOpen(true)} disabled={Boolean(busy)} />
        </GlassSurface>
      ) : null}

      {/* Edit modal */}
      <DialogShell visible={editOpen} title={t('order.editTitle')} onClose={() => !savingEdit && setEditOpen(false)}>
        <Text style={[styles.modalSection, { color: theme.text }]}>{t('order.clientSection')}</Text>
        <TextField label={t('order.customer')} value={eName} onChangeText={setEName} required />
        <TextField label={t('order.phone')} value={ePhone} onChangeText={setEPhone} keyboardType="phone-pad" required />
        <TextField label={t('order.address')} value={eAddress} onChangeText={setEAddress} />
        <Text style={[styles.modalSection, { color: theme.text }]}>{t('order.projectSection')}</Text>
        <TextField label={t('order.description')} value={eDescription} onChangeText={setEDescription} multiline required />
        <Text style={[styles.modalSection, { color: theme.text }]}>{t('order.measurements')}</Text>
        <View style={styles.tripleRow}>
          <TextField label={t('builder.width')} value={eWidth} onChangeText={setEWidth} keyboardType="decimal-pad" />
          <TextField label={t('builder.height')} value={eHeight} onChangeText={setEHeight} keyboardType="decimal-pad" />
          <TextField label={t('builder.depth')} value={eDepth} onChangeText={setEDepth} keyboardType="decimal-pad" />
        </View>
        <Text style={[styles.modalSection, { color: theme.text }]}>{t('order.financeSection')}</Text>
        <View style={styles.tripleRow}>
          <TextField label={t('order.estimatedPrice')} value={eEstimated} onChangeText={setEEstimated} keyboardType="decimal-pad" placeholder="0" />
          <TextField label={t('order.finalPrice')} value={eFinal} onChangeText={setEFinal} keyboardType="decimal-pad" placeholder="0" />
        </View>
        <Text style={[styles.modalSection, { color: theme.text }]}>{t('order.processSection')}</Text>
        <View style={styles.tripleRow}>
          <TextField label={t('order.deadline')} value={eDeadline} onChangeText={setEDeadline} placeholder={t('order.datePlaceholder')} autoCapitalize="none" />
          <TextField label={t('order.installDate')} value={eInstall} onChangeText={setEInstall} placeholder={t('order.datePlaceholder')} autoCapitalize="none" />
        </View>
        <SelectField label={t('order.assignedMaster')} value={eMaster} options={masterOptions} onChange={setEMaster} />
        <TextField label={t('order.comments')} value={eComments} onChangeText={setEComments} multiline />
        {editError ? <InlineNotice icon="alert-circle-outline" text={editError} tone="error" /> : null}
        <View style={styles.dialogActions}>
          <GlassButton label={t('common.cancel')} variant="glass" onPress={() => setEditOpen(false)} disabled={savingEdit} style={{ flex: 1 }} />
          <GlassButton label={t('common.save')} onPress={saveEdit} loading={savingEdit} disabled={savingEdit} style={{ flex: 1 }} />
        </View>
      </DialogShell>

      {/* Payment modal */}
      <DialogShell visible={payOpen} title={t('order.addPayment')} onClose={() => !paySaving && setPayOpen(false)}>
        <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
          {t('order.balance')}: <Text style={{ color: theme.text, fontFamily: fonts.bold }}>{formatMoney(balance, language)}</Text>
        </Text>
        <TextField label={t('order.paymentAmount')} value={payAmount} onChangeText={setPayAmount} keyboardType="decimal-pad" required />
        <SelectField label={t('order.paymentMethod')} value={payMethod} options={methodOptions} onChange={(value) => setPayMethod(value as PaymentMethod)} />
        <TextField label={t('order.paymentNote')} value={payNote} onChangeText={setPayNote} placeholder={t('common.comment')} optionalLabel={t('common.optional')} />
        {payError ? <InlineNotice icon="alert-circle-outline" text={payError} tone="error" /> : null}
        <View style={styles.dialogActions}>
          <GlassButton label={t('common.cancel')} variant="glass" onPress={() => setPayOpen(false)} disabled={paySaving} style={{ flex: 1 }} />
          <GlassButton label={t('order.paymentSave')} onPress={savePayment} loading={paySaving} disabled={paySaving} style={{ flex: 1 }} />
        </View>
      </DialogShell>

      <ConfirmModal
        visible={deleteOpen}
        title={t('order.delete')}
        message={t('order.deleteConfirm', { number: order.orderNumber })}
        confirmLabel={t('order.delete')}
        destructive
        busy={busy === 'delete'}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={deleteOrder}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.md,
  },
  cardContent: {
    padding: 18,
    gap: 12,
  },
  statusTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  orderNumber: {
    fontFamily: fonts.bold,
    fontSize: 13.5,
    letterSpacing: 0.4,
  },
  headline: {
    fontFamily: fonts.bold,
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.5,
  },
  progressLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  smallMuted: {
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  smallStrong: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
  },
  track: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 999,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    letterSpacing: -0.35,
  },
  subTitle: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    marginTop: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 14,
  },
  infoLabel: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 12.5,
    lineHeight: 19,
  },
  infoValue: {
    flex: 1.2,
    fontFamily: fonts.semibold,
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: 'right',
  },
  bodyText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 2,
  },
  attachments: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  attachment: {
    width: 96,
    height: 96,
    borderRadius: 16,
  },
  moneyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  moneyTile: {
    flexGrow: 1,
    flexBasis: '30%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 3,
  },
  moneyLabel: {
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  moneyValue: {
    fontFamily: fonts.bold,
    fontSize: 16.5,
    letterSpacing: -0.3,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  paymentIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentAmount: {
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  paymentMeta: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  timelineRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timelineRail: {
    width: 14,
    alignItems: 'center',
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 5,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    marginTop: 4,
  },
  timelineTitle: {
    fontFamily: fonts.medium,
    fontSize: 13.5,
    lineHeight: 19,
  },
  timelineDate: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modalSection: {
    fontFamily: fonts.bold,
    fontSize: 15,
    letterSpacing: -0.2,
    marginTop: 4,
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
