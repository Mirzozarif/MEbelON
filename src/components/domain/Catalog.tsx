import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useApp } from '@/context/AppContext';
import { CONTENT_MAX_WIDTH, fonts, radius } from '@/theme';
import type { Banner, Category, Product } from '@/types';
import { formatMoney, localizedSearchMatch, statusColorKey } from '@/utils/format';
import { localize } from '@/utils/text';
import { GlassIconButton, GlassSurface, PressableScale } from '../ui/Glass';
import { Photo } from '../ui/Media';

export function discountedPrice(product: Pick<Product, 'startingPrice' | 'discountPercent'>): number {
  return Math.round(product.startingPrice * (1 - product.discountPercent / 100));
}

interface ProductCardProps {
  product: Product;
  width: number;
  categoryName?: string;
  isFavorite: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
  style?: StyleProp<ViewStyle>;
}

export function ProductCard({ product, width, categoryName, isFavorite, onPress, onToggleFavorite, style }: ProductCardProps) {
  const { theme, language, t } = useApp();
  const price = discountedPrice(product);
  const oldPrice = product.discountPercent > 0 ? product.startingPrice : null;
  return (
    <View style={[{ width }, style]}>
      <PressableScale onPress={onPress} accessibilityLabel={localize(product.name, language)}>
        <GlassSurface radius={24} contentStyle={styles.productContent}>
          <View>
            <Photo uri={product.images[0]} style={styles.productImage} accessibilityLabel={localize(product.name, language)} />
            {product.discountPercent > 0 ? (
              <View style={[styles.saleBadge, { backgroundColor: theme.primary }]}>
                <Text style={[styles.saleText, { color: theme.onPrimary }]}>{t('product.discount', { percent: product.discountPercent })}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.productInfo}>
            {categoryName ? (
              <Text style={[styles.productCategory, { color: theme.primary }]} numberOfLines={1}>
                {categoryName.toUpperCase()}
              </Text>
            ) : null}
            <Text style={[styles.productName, { color: theme.text }]} numberOfLines={2}>
              {localize(product.name, language)}
            </Text>
            <View style={styles.priceRow}>
              <Text style={[styles.productPrice, { color: theme.text }]}>{formatMoney(price, language)}</Text>
              {oldPrice ? <Text style={[styles.oldPrice, { color: theme.textTertiary }]}>{formatMoney(oldPrice, language, false)}</Text> : null}
            </View>
          </View>
        </GlassSurface>
      </PressableScale>
      <View style={styles.favWrap} pointerEvents="box-none">
        <GlassIconButton
          icon={isFavorite ? 'heart' : 'heart-outline'}
          onPress={onToggleFavorite}
          accessibilityLabel={t('catalog.favorites')}
          size={34}
          iconSize={17}
          tint={isFavorite ? theme.primary : theme.onImage}
        />
      </View>
    </View>
  );
}

export function useGridMetrics() {
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, CONTENT_MAX_WIDTH) - 40;
  const columns = contentWidth >= 600 ? 3 : 2;
  const gap = 12;
  const cardWidth = Math.floor((contentWidth - gap * (columns - 1)) / columns);
  return { cardWidth, gap, columns };
}

interface ProductGridProps {
  products: Product[];
  categories: Category[];
  favorites: string[];
  onOpen: (product: Product) => void;
  onToggleFavorite: (product: Product) => void;
}

export function ProductGrid({ products, categories, favorites, onOpen, onToggleFavorite }: ProductGridProps) {
  const { cardWidth, gap } = useGridMetrics();
  const { language } = useApp();
  return (
    <View style={[styles.grid, { gap }]}>
      {products.map((product) => {
        const category = categories.find((item) => item.id === product.categoryId);
        return (
          <ProductCard
            key={product.id}
            product={product}
            width={cardWidth}
            categoryName={category ? localize(category.name, language) : undefined}
            isFavorite={favorites.includes(product.id)}
            onPress={() => onOpen(product)}
            onToggleFavorite={() => onToggleFavorite(product)}
          />
        );
      })}
    </View>
  );
}

interface CategoryCardProps {
  category: Category;
  selected?: boolean;
  onPress: () => void;
  width?: number;
}

export function CategoryCard({ category, selected = false, onPress, width = 118 }: CategoryCardProps) {
  const { theme, language } = useApp();
  return (
    <PressableScale onPress={onPress} accessibilityState={{ selected }} style={{ width }}>
      <View style={[styles.categoryImageWrap, { borderColor: selected ? theme.primary : theme.glassBorder }]}>
        <Photo uri={category.coverUrl || category.coverUrl} style={styles.categoryImage} />
        <LinearGradient colors={['transparent', 'rgba(12,10,8,0.72)']} style={StyleSheet.absoluteFill} />
        <View style={styles.categoryIcon}>
          <GlassSurface radius={18} contentStyle={styles.categoryIconInner}>
            <Ionicons name={category.icon as never} size={17} color="#FFFFFF" />
          </GlassSurface>
        </View>
        <Text style={styles.categoryName} numberOfLines={2}>
          {localize(category.name, language)}
        </Text>
      </View>
    </PressableScale>
  );
}

interface PromoCarouselProps {
  banners: Banner[];
  onPressBanner: (banner: Banner) => void;
}

export function PromoCarousel({ banners, onPressBanner }: PromoCarouselProps) {
  const { theme, language } = useApp();
  const { width } = useWindowDimensions();
  const pageWidth = Math.min(width - 40, CONTENT_MAX_WIDTH - 40);
  const pageHeight = Math.min(430, Math.max(320, pageWidth * 0.86));
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  if (banners.length === 0) return null;
  const gap = 12;

  const goTo = (next: number) => {
    const clamped = Math.min(banners.length - 1, Math.max(0, next));
    setIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * (pageWidth + gap), animated: true });
  };

  return (
    <View style={{ marginHorizontal: -20 }}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={pageWidth + gap}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: 20, gap }}
        onMomentumScrollEnd={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / (pageWidth + gap));
          setIndex(Math.min(banners.length - 1, Math.max(0, next)));
        }}
      >
        {banners.map((banner) => (
          <View key={banner.id} style={[styles.promo, { width: pageWidth, height: pageHeight, borderColor: theme.glassBorder }]}>
            <Photo uri={banner.imageUrl} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={['rgba(10,8,6,0.04)', 'rgba(10,8,6,0.30)', 'rgba(10,8,6,0.86)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
            <View style={styles.promoContent}>
              <Text style={styles.promoSubtitle} numberOfLines={2}>
                {localize(banner.subtitle, language)}
              </Text>
              <Text style={styles.promoTitle} numberOfLines={3}>
                {localize(banner.title, language)}
              </Text>
              <Pressable
                onPress={() => onPressBanner(banner)}
                accessibilityRole="button"
                accessibilityLabel={localize(banner.ctaLabel, language)}
                style={({ pressed }) => [styles.promoCta, pressed && { opacity: 0.86 }]}
              >
                <Text style={styles.promoCtaText}>{localize(banner.ctaLabel, language)}</Text>
                <Ionicons name="arrow-forward" size={16} color="#1A1815" />
              </Pressable>
            </View>
          </View>
        ))}
      </ScrollView>
      {banners.length > 1 ? (
        <View style={styles.promoDots}>
          <GlassIconButton icon="chevron-back" onPress={() => goTo(index - 1)} accessibilityLabel="Previous banner" size={30} iconSize={16} disabled={index === 0} />
          {banners.map((banner, i) => (
            <Pressable key={banner.id} onPress={() => goTo(i)} accessibilityLabel={`Banner ${i + 1}`} hitSlop={8}>
              <View style={[styles.promoDot, { backgroundColor: i === index ? theme.primary : theme.textTertiary, width: i === index ? 18 : 6 }]} />
            </Pressable>
          ))}
          <GlassIconButton icon="chevron-forward" onPress={() => goTo(index + 1)} accessibilityLabel="Next banner" size={30} iconSize={16} disabled={index === banners.length - 1} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  productContent: {
    padding: 8,
    gap: 8,
  },
  productImage: {
    width: '100%',
    aspectRatio: 1.04,
    borderRadius: 19,
  },
  saleBadge: {
    position: 'absolute',
    top: 9,
    left: 9,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
  },
  saleText: {
    fontFamily: fonts.bold,
    fontSize: 11,
  },
  favWrap: {
    position: 'absolute',
    top: 7,
    right: 7,
    zIndex: 2,
  },
  productInfo: {
    paddingHorizontal: 6,
    paddingBottom: 5,
    gap: 3,
  },
  productCategory: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    letterSpacing: 0.8,
  },
  productName: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.2,
    minHeight: 40,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: 6,
    rowGap: 1,
    marginTop: 3,
  },
  productPrice: {
    fontFamily: fonts.bold,
    fontSize: 14,
    letterSpacing: -0.2,
  },
  oldPrice: {
    fontFamily: fonts.medium,
    fontSize: 11.5,
    textDecorationLine: 'line-through',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  categoryImageWrap: {
    height: 136,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    justifyContent: 'flex-end',
    backgroundColor: '#2A2723',
  },
  categoryImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  categoryIcon: {
    position: 'absolute',
    top: 8,
    left: 8,
  },
  categoryIconInner: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryName: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
    lineHeight: 17,
    color: '#FFFFFF',
    padding: 10,
    paddingTop: 24,
    letterSpacing: -0.1,
  },
  promo: {
    borderRadius: 30,
    overflow: 'hidden',
    backgroundColor: '#1E1C19',
    borderWidth: 1,
  },
  promoContent: {
    position: 'absolute',
    left: 22,
    right: 22,
    bottom: 22,
    gap: 8,
  },
  promoSubtitle: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.84)',
  },
  promoTitle: {
    fontFamily: fonts.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.8,
    color: '#FFFFFF',
    maxWidth: 430,
  },
  promoCta: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#FFF9F2',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
  },
  promoCtaText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: '#1A1815',
  },
  promoDots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
  },
  promoDot: {
    height: 6,
    borderRadius: 3,
  },
});

// Re-exported for screens that build custom filtered cards from unsaved drafts.
export function matchesProductQuery(product: Product, query: string): boolean {
  return localizedSearchMatch(product.name, query) || localizedSearchMatch(product.description, query);
}

export { statusColorKey };
