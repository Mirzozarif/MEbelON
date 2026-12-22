import { router } from 'expo-router';
import React from 'react';

import { EmptyState, PageHeader, Screen } from '@/components/ui/Layout';
import { useApp } from '@/context/AppContext';

/** Client-side gate for admin screens. The server still enforces roles with RLS in production. */
export function AdminGuard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const { t, user, isAdmin } = useApp();
  if (!user) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={32}>
        <PageHeader title={title} subtitle={subtitle} />
        <EmptyState
          icon="lock-closed-outline"
          title={t('auth.needAccount')}
          text={t('admin.accessDeniedText')}
          actionLabel={t('auth.signIn')}
          onAction={() => router.push({ pathname: '/sign-in', params: { next: '/admin' } })}
        />
      </Screen>
    );
  }
  if (!isAdmin) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={32}>
        <PageHeader title={title} subtitle={subtitle} />
        <EmptyState
          icon="shield-outline"
          title={t('admin.accessDenied')}
          text={t('admin.accessDeniedText')}
          actionLabel={t('admin.backHome')}
          onAction={() => router.replace('/home')}
        />
      </Screen>
    );
  }
  return <>{children}</>;
}
