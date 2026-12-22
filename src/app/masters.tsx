import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PortfolioCard } from '@/components/domain/Orders';
import { Badge, GlassButton, GlassSurface, SectionHeader } from '@/components/ui/Glass';
import { EmptyState, PageHeader, Screen } from '@/components/ui/Layout';
import { Avatar } from '@/components/ui/Media';
import { useApp } from '@/context/AppContext';
import { fonts, spacing } from '@/theme';
import { telUrl, telegramUrl, whatsappUrl } from '@/utils/links';
import { localize } from '@/utils/text';

function yearsLabel(count: number, t: (key: 'masters.years' | 'masters.yearsOne', params?: Record<string, number>) => string): string {
  const lastTwo = count % 100;
  const last = count % 10;
  const one = last === 1 && lastTwo !== 11;
  return t(one ? 'masters.yearsOne' : 'masters.years', { count });
}

export default function MastersScreen() {
  const { theme, t, language, data } = useApp();
  const masters = data.masters;
  const categoryName = (id: string) => {
    const category = data.categories.find((item) => item.id === id);
    return category ? localize(category.name, language) : undefined;
  };

  const open = (url: string) => {
    if (url) Linking.openURL(url).catch(() => undefined);
  };

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} bottomPadding={40}>
      <PageHeader title={t('masters.title')} />
      <Text style={[styles.lead, { color: theme.textSecondary }]}>{t('masters.subtitle')}</Text>

      {masters.length === 0 ? (
        <EmptyState icon="people-outline" title={t('masters.empty')} />
      ) : (
        masters.map((master) => {
          const projects = data.portfolio.filter((project) => project.masterId === master.id && project.isPublished);
          const call = telUrl(master.phone);
          const wa = whatsappUrl(master.whatsapp || master.phone);
          const tg = telegramUrl(master.telegram);
          return (
            <GlassSurface key={master.id} style={styles.card} contentStyle={styles.cardContent}>
              <View style={styles.top}>
                <Avatar uri={master.photoUrl} name={master.name} size={68} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.name, { color: theme.text }]}>{master.name}</Text>
                  <Text style={[styles.spec, { color: theme.primary }]}>{localize(master.specialization, language)}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                    <Badge icon="time-outline" label={`${t('masters.experience')}: ${yearsLabel(master.experienceYears, t)}`} tone="info" />
                    <Badge icon="checkmark-done-outline" label={`${t('masters.completed')}: ${master.completedProjects}`} tone="success" />
                  </View>
                </View>
              </View>

              {localize(master.bio, language) ? (
                <View style={{ gap: 4 }}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>{t('masters.about')}</Text>
                  <Text style={[styles.body, { color: theme.textSecondary }]}>{localize(master.bio, language)}</Text>
                </View>
              ) : null}

              <View style={{ gap: 8 }}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>{t('masters.contact')}</Text>
                <View style={styles.contactRow}>
                  {call ? <GlassButton label={t('masters.call')} icon="call-outline" size="sm" variant="glass" onPress={() => open(call)} style={{ flexGrow: 1 }} /> : null}
                  {wa ? <GlassButton label={t('home.whatsapp')} icon="logo-whatsapp" size="sm" variant="glass" onPress={() => open(wa)} style={{ flexGrow: 1 }} /> : null}
                  {tg ? <GlassButton label={t('home.telegram')} icon="paper-plane-outline" size="sm" variant="glass" onPress={() => open(tg)} style={{ flexGrow: 1 }} /> : null}
                </View>
              </View>

              {projects.length > 0 ? (
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="images-outline" size={16} color={theme.primary} />
                    <Text style={[styles.subTitle, { color: theme.text }]}>{t('masters.projects')}</Text>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 10 }}>
                    {projects.map((project) => (
                      <PortfolioCard
                        key={project.id}
                        project={project}
                        width={220}
                        categoryName={categoryName(project.categoryId)}
                        onPress={() => router.push('/portfolio')}
                      />
                    ))}
                  </ScrollView>
                </View>
              ) : null}
            </GlassSurface>
          );
        })
      )}

      <SectionHeader
        style={{ marginTop: spacing.xxl }}
        title={t('portfolio.title')}
        subtitle={t('portfolio.subtitle')}
        actionLabel={t('home.portfolioLink')}
        onAction={() => router.push('/portfolio')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: spacing.md,
  },
  card: {
    marginTop: spacing.md,
  },
  cardContent: {
    padding: 18,
    gap: 14,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.4,
  },
  spec: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  contactRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
  },
});
