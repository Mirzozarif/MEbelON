import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useApp } from '@/context/AppContext';
import { CONTENT_MAX_WIDTH, fonts } from '@/theme';
import { initials } from '@/utils/format';

interface PhotoProps {
  uri?: string | null;
  style?: StyleProp<ViewStyle>;
  contentFit?: 'cover' | 'contain';
  transition?: number;
  accessibilityLabel?: string;
}

/** expo-image wrapper with disk cache, rounded fallback and graceful error state. */
export function Photo({ uri, style, contentFit = 'cover', transition = 220, accessibilityLabel }: PhotoProps) {
  const { theme } = useApp();
  const [failed, setFailed] = useState(false);
  const source = uri ? { uri } : null;
  if (!source || failed) {
    return (
      <View style={[styles.placeholder, { backgroundColor: theme.skeleton }, style]}>
        <Ionicons name="image-outline" size={26} color={theme.textTertiary} />
      </View>
    );
  }
  return (
    <Image
      source={source}
      style={[styles.placeholder, { backgroundColor: theme.skeleton }, style] as StyleProp<ImageStyle>}
      contentFit={contentFit}
      transition={transition}
      cachePolicy="memory-disk"
      onError={() => setFailed(true)}
      accessibilityLabel={accessibilityLabel}
      recyclingKey={uri ?? undefined}
    />
  );
}

export function Avatar({ uri, name, size = 44, style }: { uri?: string | null; name: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const { theme } = useApp();
  if (uri) {
    return <Photo uri={uri} style={[{ width: size, height: size, borderRadius: size / 2 }, style]} accessibilityLabel={name} />;
  }
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
        style,
      ]}
    >
      <Text style={{ fontFamily: fonts.semibold, fontSize: size * 0.34, color: theme.primary }}>{initials(name) || '·'}</Text>
    </View>
  );
}

interface PhotoPagerProps {
  images: string[];
  aspectRatio?: number;
  style?: StyleProp<ViewStyle>;
  rounded?: boolean;
}

/** Swipeable photo gallery with page dots. Used on product details and portfolio cards. */
export function PhotoPager({ images, aspectRatio = 0.86, style, rounded = true }: PhotoPagerProps) {
  const { theme } = useApp();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const pageWidth = Math.min(width - 40, CONTENT_MAX_WIDTH - 40);
  const pageHeight = pageWidth * aspectRatio;
  const safeImages = images.length > 0 ? images : [''];
  return (
    <View style={style}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        onMomentumScrollEnd={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
          setIndex(Math.min(safeImages.length - 1, Math.max(0, next)));
        }}
        style={{ width: pageWidth, height: pageHeight, borderRadius: rounded ? 28 : 0, overflow: 'hidden' }}
      >
        {safeImages.map((uri, i) => (
          <Photo key={`${uri}-${i}`} uri={uri} style={{ width: pageWidth, height: pageHeight }} />
        ))}
      </ScrollView>
      {safeImages.length > 1 ? (
        <View style={styles.dots}>
          {safeImages.map((uri, i) => (
            <View
              key={`${uri}-dot-${i}`}
              style={[
                styles.dot,
                { backgroundColor: i === index ? theme.onImage : 'rgba(255,255,255,0.48)', width: i === index ? 22 : 7 },
              ]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dots: {
    position: 'absolute',
    bottom: 14,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
});
