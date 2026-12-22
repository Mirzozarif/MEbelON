import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useApp } from '@/context/AppContext';
import { fonts, radius, spacing } from '@/theme';
import { GlassButton, GlassIconButton, GlassSurface } from './Glass';

interface DialogShellProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** Centered glass dialog, shared by confirmations, prompts and small forms. */
export function DialogShell({ visible, title, onClose, children }: DialogShellProps) {
  const { theme, t } = useApp();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: theme.overlay }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} />
        <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
          <GlassSurface radius={radius.xl} elevated style={styles.dialog} contentStyle={styles.dialogContent}>
            <View style={styles.header}>
              <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
              <GlassIconButton icon="close" onPress={onClose} accessibilityLabel={t('common.close')} size={36} iconSize={18} />
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
              {children}
            </ScrollView>
          </GlassSurface>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({ visible, title, message, confirmLabel, cancelLabel, destructive = false, busy = false, onConfirm, onCancel }: ConfirmModalProps) {
  const { t, theme } = useApp();
  return (
    <DialogShell visible={visible} title={title} onClose={onCancel}>
      {message ? <Text style={[styles.message, { color: theme.textSecondary }]}>{message}</Text> : null}
      <View style={styles.actions}>
        <GlassButton label={cancelLabel ?? t('common.cancel')} variant="glass" onPress={onCancel} disabled={busy} style={{ flex: 1 }} />
        <GlassButton label={confirmLabel ?? t('common.confirm')} variant={destructive ? 'danger' : 'primary'} onPress={onConfirm} loading={busy} disabled={busy} style={{ flex: 1 }} />
      </View>
    </DialogShell>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
  },
  safe: {
    flex: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  dialog: {
    maxHeight: '84%',
  },
  dialogContent: {
    padding: 18,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  title: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  body: {
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  message: {
    fontFamily: fonts.regular,
    fontSize: 14.5,
    lineHeight: 21,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.xs,
  },
});
