import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { CategoryCard, ProductCard, ProductGrid, PromoCarousel } from '@/components/domain/Catalog';
import { PortfolioCard, ReviewCard } from '@/components/domain/Orders';
import { GlassButton, GlassIconButton, GlassSurface, PressableScale, SectionHeader } from '@/components/ui/Glass';
import { Screen } from '@/components/ui/Layout';
import { Avatar, Photo } from '@/components/ui/Media';
import { useApp } from '@/context/AppContext';
import { fonts, radius, spacing } from '@/theme';
import type { Product } from '@/types';
import { instagramUrl, telUrl, telegramUrl, whatsappUrl } from '@/utils/links';
import { localize } from '@/utils/text';

export default function HomeScreen() {
  const { theme, t, language, data, user, refreshing, refresh, toggleFavorite, notify, mode } = useApp();
  const [query, setQuery] = useState('');

  const activeProducts = useMemo(() => data.products.filter((product) => product.isActive), [data.products]);
  const activeCategories = useMemo(() => data.categories.filter((category) => category.isActive), [data.categories]);
  const featured = useMemo(() => activeProducts.filter((product) => product.isFeatured).slice(0, 6), [activeProducts]);
  const popular = useMemo(() => activeProducts.filter((product) => product.isPopular).slice(0, 6), [activeProducts]);
  const offers = useMemo(() => activeProducts.filter((product) => product.discountPercent > 0).slice(0, 4), [activeProducts]);
  const reviews = useMemo(() => data.reviews.filter((review) => review.status === 'approved').slice(0, 2), [data.reviews]);
  const masters = useMemo(() => data.masters.filter((master) => master.isActive), [data.masters]);
  const settings = data.settings;
  const unread = user ? data.notifications.filter((item) => !item.isRead).length : 0;

  const requireAuth = (next: string): boolean => {
    if (user) return true;
    router.push({ pathname: '/sign-in', params: { next } });
    return false;
  };

  const submitSearch = () => {
    const q = query.trim();
    router.push(q ? { pathname: '/catalog', params: { q } } : '/catalog');
  };

  const openProduct = (product: Product) => {
    router.push({ pathname: '/product/[id]', params: { id: product.id } });
  };

  const onToggleFavorite = async (product: Product) => {
    if (!requireAuth('/home')) return;
    try {
      const added = await toggleFavorite(product.id);
      notify(added ? t('common.saved') : t('common.deleted'));
    } catch {
      notify(t('common.errorGeneric'), 'error');
    }
  };

  const openExternal = async (url: string) => {
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch {
      notify(t('common.errorGeneric'), 'error');
    }
  };

  const openBanner = async (target: string) => {
    if (!target) return;
    if (/^https?:\/\//i.test(target)) {
      await openExternal(target);
      return;
    }
    router.push(target as never);
  };

  const builderImage = data.portfolio[0]?.images[0] ?? featured[0]?.images[0];
  const categoryName = (categoryId: string) => {
    const category = data.categories.find((item) => item.id === categoryId);
    return category ? localize(category.name, language) : undefined;
  };
  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.primary} colors={[theme.primary]} />}
      bottomPadding={28}
    >
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.brand}>
          <GlassSurface radius={15} contentStyle={styles.brandMark}>
            <Text style={[styles.brandLetter, { color: theme.text }]}>M</Text>
          </GlassSurface>
          <View>
            <Text style={[styles.brandName, { color: theme.text }]}>{settings.brandName || t('app.brand')}</Text>
            <Text style={[styles.brandCity, { color: theme.textSecondary }]}>
              {settings.city}{settings.country ? `, ${settings.country}` : ''}
            </Text>
          </View>
        </View>
        <View style={styles.topActions}>
          <View>
            <GlassIconButton
              icon="notifications-outline"
              onPress={() => router.push(user ? '/notifications' : { pathname: '/sign-in', params: { next: '/notifications' } })}
              accessibilityLabel={t('profile.notifications')}
              size={42}
            />
            {unread > 0 ? <View style={[styles.unreadDot, { backgroundColor: theme.primary, borderColor: theme.background }]} /> : null}
          </View>
          <PressableScale
            onPress={() => router.push('/profile' as never)}
            accessibilityLabel={t('tabs.profile')}
            style={styles.avatarButton}
          >
            <Avatar name={user?.fullName ?? t('tabs.profile')} uri={user?.avatarUrl} size={42} />
          </PressableScale>
        </View>
      </View>

      {/* Welcome */}
      <View style={styles.hero}>
        <Text style={[styles.kicker, { color: theme.primary }]}>{t('home.greeting').toUpperCase()}</Text>
        <Text style={[styles.heroTitle, { color: theme.text }]}>{t('home.title')}</Text>
        <Text style={[styles.heroSubtitle, { color: theme.textSecondary }]}>{t('home.subtitle')}</Text>
      </View>

      {/* Search */}
      <GlassSurface radius={radius.pill} contentStyle={styles.searchRow}>
        <Ionicons name="search-outline" size={19} color={theme.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('home.searchPlaceholder')}
          placeholderTextColor={theme.textTertiary}
          style={[styles.searchInput, { color: theme.text }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
          returnKeyType="search"
          onSubmitEditing={submitSearch}
          autoCapitalize="none"
          accessibilityLabel={t('home.searchPlaceholder')}
        />
        {query.trim().length > 0 ? (
          <PressableScale onPress={submitSearch} accessibilityLabel={t('common.search')} style={[styles.searchGo, { backgroundColor: theme.primary }]}>
            <Ionicons name="arrow-forward" size={17} color={theme.onPrimary} />
          </PressableScale>
        ) : null}
      </GlassSurface>

      {/* Promo banners */}
      {data.banners.filter((banner) => banner.isActive).length > 0 ? (
        <View style={{ marginTop: spacing.xl }}>
          <PromoCarousel banners={data.banners.filter((banner) => banner.isActive)} onPressBanner={(banner) => openBanner(banner.ctaTarget)} />
        </View>
      ) : null}

      {/* Categories */}
      {activeCategories.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('home.categories')} actionLabel={t('home.catalogLink')} onAction={() => router.push('/catalog')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.hScrollContent}>
            {activeCategories.map((category) => (
              <CategoryCard
                key={category.id}
                category={category}
                onPress={() => router.push({ pathname: '/catalog', params: { category: category.slug } })}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Featured */}
      {featured.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('home.featured')} subtitle={t('home.featuredSub')} actionLabel={t('common.all')} onAction={() => router.push('/catalog')} />
          <ProductGrid
            products={featured.slice(0, 4)}
            categories={data.categories}
            favorites={data.favorites}
            onOpen={openProduct}
            onToggleFavorite={onToggleFavorite}
          />
        </View>
      ) : null}

      {/* Custom builder feature */}
      <View style={styles.section}>
        <GlassSurface contentStyle={styles.builderCard}>
          {builderImage ? (
            <View style={styles.builderImageWrap}>
              <Photo uri={builderImage} style={styles.builderImage} />
            </View>
          ) : null}
          <View style={{ padding: builderImage ? 18 : 8, gap: 8 }}>
            <Text style={[styles.builderKicker, { color: theme.primary }]}>{t('home.builderKicker').toUpperCase()}</Text>
            <Text style={[styles.builderTitle, { color: theme.text }]}>{t('home.builderTitle')}</Text>
            <Text style={[styles.builderText, { color: theme.textSecondary }]}>{t('home.builderText')}</Text>
            <GlassButton label={t('home.builderCta')} onPress={() => router.push('/builder')} icon="options-outline" style={{ alignSelf: 'flex-start', marginTop: 4 }} />
          </View>
        </GlassSurface>
      </View>

      {/* Popular */}
      {popular.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('home.popular')} subtitle={t('home.popularSub')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.hScrollContent}>
            {popular.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                width={194}
                categoryName={categoryName(product.categoryId)}
                isFavorite={data.favorites.includes(product.id)}
                onPress={() => openProduct(product)}
                onToggleFavorite={() => onToggleFavorite(product)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Special offers */}
      {offers.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('home.offers')} subtitle={t('product.discount', { percent: Math.max(...offers.map((item) => item.discountPercent)) })} />
          <ProductGrid
            products={offers.slice(0, 2)}
            categories={data.categories}
            favorites={data.favorites}
            onOpen={openProduct}
            onToggleFavorite={onToggleFavorite}
          />
        </View>
      ) : null}

      {/* Portfolio */}
      {data.portfolio.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('home.portfolio')} subtitle={t('home.portfolioSub')} actionLabel={t('home.portfolioLink')} onAction={() => router.push('/portfolio')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.hScrollContent}>
            {data.portfolio.slice(0, 4).map((project) => (
              <PortfolioCard key={project.id} project={project} width={266} categoryName={categoryName(project.categoryId)} onPress={() => router.push('/portfolio')} />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Masters teaser */}
      {masters.length > 0 ? (
        <PressableScale onPress={() => router.push('/masters')} style={{ marginTop: spacing.xxl }} accessibilityLabel={t('home.masters')}>
          <GlassSurface contentStyle={styles.mastersTeaser}>
            <View style={styles.avatarStack}>
              {masters.slice(0, 3).map((master, index) => (
                <Avatar key={master.id} name={master.name} uri={master.photoUrl} size={44} style={{ marginLeft: index === 0 ? 0 : -12, borderWidth: 2, borderColor: theme.surfaceSolid }} />
              ))}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.teaserTitle, { color: theme.text }]}>{t('home.masters')}</Text>
              <Text style={[styles.teaserText, { color: theme.textSecondary }]}>{t('home.mastersSub')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.textTertiary} />
          </GlassSurface>
        </PressableScale>
      ) : null}

      {/* Reviews */}
      {reviews.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('home.reviews')} subtitle={t('home.reviewsSub')} />
          <View style={{ gap: 10 }}>
            {reviews.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </View>
        </View>
      ) : null}

      {/* Contact & consultation */}
      <View style={styles.section}>
        <GlassSurface contentStyle={styles.contactCard}>
          <View style={[styles.contactIcon, { backgroundColor: theme.primarySoft }]}>
            <Ionicons name="chatbubbles-outline" size={22} color={theme.primary} />
          </View>
          <Text style={[styles.contactTitle, { color: theme.text }]}>{t('home.contactTitle')}</Text>
          <Text style={[styles.contactText, { color: theme.textSecondary }]}>{t('home.contactText')}</Text>
          <View style={styles.contactButtons}>
            {settings.whatsapp ? (
              <GlassButton label={t('home.whatsapp')} icon="logo-whatsapp" variant="primary" size="sm" onPress={() => openExternal(whatsappUrl(settings.whatsapp))} />
            ) : null}
            {settings.phone ? (
              <GlassButton label={t('home.call')} icon="call-outline" variant="glass" size="sm" onPress={() => openExternal(telUrl(settings.phone))} />
            ) : null}
            {settings.telegram ? (
              <GlassButton label={t('home.telegram')} icon="paper-plane-outline" variant="glass" size="sm" onPress={() => openExternal(telegramUrl(settings.telegram))} />
            ) : null}
            {settings.instagram ? (
              <GlassButton label={t('home.instagram')} icon="logo-instagram" variant="glass" size="sm" onPress={() => openExternal(instagramUrl(settings.instagram))} />
            ) : null}
          </View>
          <View style={[styles.contactInfo, { borderTopColor: theme.divider }]}>
            <View style={styles.contactInfoRow}>
              <Ionicons name="location-outline" size={17} color={theme.textSecondary} />
              <Text style={[styles.contactInfoText, { color: theme.textSecondary }]}>{localize(settings.address, language) || localize(settings.landmark, language)}</Text>
            </View>
            {localize(settings.landmark, language) ? (
              <View style={styles.contactInfoRow}>
                <Ionicons name="navigate-outline" size={17} color={theme.textSecondary} />
                <Text style={[styles.contactInfoText, { color: theme.textSecondary }]}>{localize(settings.landmark, language)}</Text>
              </View>
            ) : null}
            {localize(settings.workingHours, language) ? (
              <View style={styles.contactInfoRow}>
                <Ionicons name="time-outline" size={17} color={theme.textSecondary} />
                <Text style={[styles.contactInfoText, { color: theme.textSecondary }]}>{localize(settings.workingHours, language)}</Text>
              </View>
            ) : null}
          </View>
        </GlassSurface>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={[styles.footerBrand, { color: theme.textSecondary }]}>{settings.brandName} · {settings.city}</Text>
        <Text style={[styles.footerNote, { color: theme.textTertiary }]}>{mode === 'demo' ? t('common.demoModeText') : `${t('app.name')} · ${t('common.version')}`}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLetter: {
    fontFamily: fonts.extrabold,
    fontSize: 20,
    letterSpacing: -0.5,
  },
  brandName: {
    fontFamily: fonts.bold,
    fontSize: 14,
    letterSpacing: 0.4,
  },
  brandCity: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
    marginTop: 1,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  unreadDot: {
    position: 'absolute',
    top: 1,
    right: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
  avatarButton: {
    borderRadius: 22,
  },
  hero: {
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
    gap: 9,
  },
  kicker: {
    fontFamily: fonts.bold,
    fontSize: 11,
    letterSpacing: 1.5,
  },
  heroTitle: {
    fontFamily: fonts.bold,
    fontSize: Platform.OS === 'web' ? 39 : 36,
    lineHeight: Platform.OS === 'web' ? 45 : 42,
    letterSpacing: -1.3,
  },
  heroSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    maxWidth: 520,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 16,
    paddingRight: 7,
    paddingVertical: 6,
    minHeight: 52,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 15,
    paddingVertical: 8,
  },
  searchGo: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    marginTop: spacing.xxl + 4,
    gap: spacing.lg,
  },
  bleed: {
    marginHorizontal: -20,
  },
  hScrollContent: {
    paddingHorizontal: 20,
    gap: 12,
    paddingBottom: 4,
  },
  builderCard: {
    overflow: 'hidden',
  },
  builderImageWrap: {
    padding: 8,
    paddingBottom: 0,
  },
  builderImage: {
    width: '100%',
    height: 178,
    borderRadius: 23,
  },
  builderKicker: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1.2,
  },
  builderTitle: {
    fontFamily: fonts.bold,
    fontSize: 23,
    lineHeight: 29,
    letterSpacing: -0.6,
  },
  builderText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  mastersTeaser: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  teaserTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15.5,
    letterSpacing: -0.2,
  },
  teaserText: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 2,
  },
  contactCard: {
    padding: 22,
    alignItems: 'flex-start',
    gap: 8,
  },
  contactIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  contactTitle: {
    fontFamily: fonts.bold,
    fontSize: 23,
    lineHeight: 29,
    letterSpacing: -0.6,
  },
  contactText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  contactButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  contactInfo: {
    width: '100%',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 10,
    paddingTop: 13,
    gap: 8,
  },
  contactInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  contactInfoText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  footer: {
    marginTop: spacing.xxxl,
    alignItems: 'center',
    gap: 4,
  },
  footerBrand: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.4,
  },
  footerNote: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
    textAlign: 'center',
  },
});
