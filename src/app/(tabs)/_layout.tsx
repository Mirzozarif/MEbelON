import { Ionicons } from '@expo/vector-icons';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassSurface, type IconName } from '@/components/ui/Glass';
import { useApp } from '@/context/AppContext';
import type { TranslationKey } from '@/i18n';
import { TAB_BAR_MAX_WIDTH, fonts, radius } from '@/theme';

const TAB_META: Record<string, { icon: IconName; activeIcon: IconName; labelKey: TranslationKey }> = {
  home: { icon: 'home-outline', activeIcon: 'home', labelKey: 'tabs.home' },
  catalog: { icon: 'grid-outline', activeIcon: 'grid', labelKey: 'tabs.catalog' },
  calculator: { icon: 'calculator-outline', activeIcon: 'calculator', labelKey: 'tabs.calculator' },
  orders: { icon: 'receipt-outline', activeIcon: 'receipt', labelKey: 'tabs.orders' },
  profile: { icon: 'person-outline', activeIcon: 'person', labelKey: 'tabs.profile' },
};

/** Floating Liquid Glass tab bar. It participates in layout, so screens never hide behind it. */
function GlassTabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const { theme, t, data, user } = useApp();
  const unread = user ? data.notifications.filter((item) => !item.isRead).length : 0;

  return (
    <View style={{ height: 68 + insets.bottom, backgroundColor: 'transparent' }} pointerEvents="box-none">
      <View
        pointerEvents="box-none"
        style={[styles.tabBarPosition, { bottom: insets.bottom + 8 }]}
      >
        <GlassSurface
          radius={33}
          elevated
          style={styles.tabBarGlass}
          contentStyle={styles.tabBarContent}
        >
          {state.routes.map((route, index) => {
            const meta = TAB_META[route.name] ?? TAB_META.home;
            const focused = state.index === index;
            const onPress = () => navigateToTab(route.key);
            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={t(meta.labelKey)}
                style={({ pressed }) => [
                  styles.tabItem,
                  focused && { backgroundColor: theme.chipActive },
                  pressed && !focused && { opacity: 0.65 },
                ]}
              >
                <View>
                  <Ionicons name={focused ? meta.activeIcon : meta.icon} size={21} color={focused ? theme.onChipActive : theme.textSecondary} />
                  {route.name === 'profile' && unread > 0 && !focused ? (
                    <View style={[styles.unreadDot, { backgroundColor: theme.primary, borderColor: theme.surfaceSolid }]} />
                  ) : null}
                </View>
                <Text
                  style={[styles.tabLabel, { color: focused ? theme.onChipActive : theme.textSecondary }]}
                  numberOfLines={1}
                >
                  {t(meta.labelKey)}
                </Text>
              </Pressable>
            );
          })}
        </GlassSurface>
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
      tabBar={(props) => <GlassTabBar {...props} />}
    >
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="catalog" options={{ title: 'Catalog' }} />
      <Tabs.Screen name="calculator" options={{ title: 'Estimate' }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBarPosition: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  tabBarGlass: {
    width: '100%',
    maxWidth: TAB_BAR_MAX_WIDTH,
  },
  tabBarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    gap: 2,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderRadius: radius.lg + 2,
  },
  tabLabel: {
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    letterSpacing: -0.1,
  },
  unreadDot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
  },
});
