import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';

import { createRepository, getRuntimeConfig, type RuntimeMode } from '@/data';
import { RepoError, type Repository } from '@/data/repository';
import { translate, type TranslateParams, type TranslationKey } from '@/i18n';
import { darkTheme, lightTheme, type AppTheme } from '@/theme';
import type { AuthUser, DataSnapshot, Language, ThemeMode } from '@/types';
import { isStaffRole } from '@/utils/format';

const KEYS = {
  onboarding: '@mebelon/onboarding/v1',
  language: '@mebelon/language',
  theme: '@mebelon/theme',
  snapshot: '@mebelon/snapshot',
};

export interface ToastMessage {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

export interface SignUpInput {
  email: string;
  password: string;
  fullName: string;
  phone: string;
}

interface AppContextValue {
  ready: boolean;
  refreshing: boolean;
  mode: RuntimeMode;
  repo: Repository | null;
  user: AuthUser | null;
  isStaff: boolean;
  isAdmin: boolean;
  language: Language;
  setLanguage: (language: Language) => Promise<void>;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  theme: AppTheme;
  isDark: boolean;
  onboardingDone: boolean;
  completeOnboarding: () => Promise<void>;
  data: DataSnapshot;
  offlineCache: boolean;
  loadError: string | null;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  signUp: (input: SignUpInput) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<AuthUser, 'fullName' | 'phone' | 'address' | 'avatarUrl' | 'preferredLanguage'>>) => Promise<AuthUser>;
  toggleFavorite: (productId: string) => Promise<boolean>;
  t: (key: TranslationKey, params?: TranslateParams) => string;
  notify: (message: string, tone?: ToastMessage['tone']) => void;
  toast: ToastMessage | null;
  clearToast: () => void;
}

const EMPTY_SNAPSHOT: DataSnapshot = {
  categories: [],
  products: [],
  materials: [],
  calculatorConfig: {
    currency: 'TJS',
    sheetWastePercent: 15,
    edgeWastePercent: 10,
    laborRatePerM2: 220,
    edgeBandingRatePerM: 25,
    installationRatePerM2: 120,
    installationFixed: 250,
    manufacturingOverheadPercent: 12,
    targetMarginPercent: 25,
    hardwareTiers: [],
    accessories: [],
  },
  settings: {
    brandName: 'NOVA MEBEL',
    city: 'Худжанд',
    country: 'Таджикистан',
    landmark: { ru: '', tj: '', en: '' },
    address: { ru: '', tj: '', en: '' },
    currency: 'TJS',
    phone: '',
    whatsapp: '',
    telegram: '',
    instagram: '',
    email: '',
    workingHours: { ru: '', tj: '', en: '' },
    about: { ru: '', tj: '', en: '' },
  },
  banners: [],
  orders: [],
  customers: [],
  masters: [],
  portfolio: [],
  reviews: [],
  favorites: [],
  notifications: [],
  calculations: [],
};

const AppContext = createContext<AppContextValue | null>(null);

function isLanguage(value: string | null): value is Language {
  return value === 'ru' || value === 'tj' || value === 'en';
}

function isThemeMode(value: string | null): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

async function readSnapshot(repo: Repository, user: AuthUser | null): Promise<DataSnapshot> {
  const isStaff = isStaffRole(user?.role);
  const customerReads = user
    ? Promise.all([
        repo.getOrders(),
        repo.getFavorites(),
        repo.getNotifications(),
        repo.getCalculations(),
        isStaff ? repo.getCustomers() : Promise.resolve([] as DataSnapshot['customers']),
      ])
    : Promise.resolve([[], [], [], [], []] as [DataSnapshot['orders'], string[], DataSnapshot['notifications'], DataSnapshot['calculations'], DataSnapshot['customers']]);

  const [categories, products, materials, calculatorConfig, settings, banners, masters, portfolio, reviews, readA, readB, readC, readD, readE] = await Promise.all([
    repo.getCategories(isStaff),
    repo.getProducts(isStaff),
    repo.getMaterials(isStaff),
    repo.getCalculatorConfig(),
    repo.getBusinessSettings(),
    repo.getBanners(isStaff),
    repo.getMasters(isStaff),
    repo.getPortfolio(false),
    repo.getReviews(false),
    customerReads.then((result) => result[0]),
    customerReads.then((result) => result[1]),
    customerReads.then((result) => result[2]),
    customerReads.then((result) => result[3]),
    customerReads.then((result) => result[4]),
  ]);

  return {
    categories,
    products,
    materials,
    calculatorConfig,
    settings,
    banners,
    orders: readA,
    customers: readE,
    masters,
    portfolio,
    reviews,
    favorites: readB,
    notifications: readC,
    calculations: readD,
    savedAt: new Date().toISOString(),
  };
}

const SIGN_IN_ERRORS: Record<string, TranslationKey> = {
  invalid_credentials: 'auth.errorInvalid',
  email_exists: 'auth.errorEmailExists',
  weak_password: 'auth.errorWeakPassword',
  email_confirmation_required: 'auth.errorEmailConfirmation',
  rate_limit: 'auth.errorRateLimit',
};

export function authErrorKey(error: unknown): TranslationKey {
  if (error instanceof RepoError) return SIGN_IN_ERRORS[error.code] ?? 'auth.errorGeneric';
  return 'auth.errorGeneric';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [mode, setMode] = useState<RuntimeMode>('unconfigured');
  const [repo, setRepo] = useState<Repository | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [language, setLanguageState] = useState<Language>('ru');
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [onboardingDone, setOnboardingDone] = useState(true);
  const [data, setData] = useState<DataSnapshot>(EMPTY_SNAPSHOT);
  const [offlineCache, setOfflineCache] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastCounter = useRef(0);

  const clearToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const notify = useCallback((message: string, tone: ToastMessage['tone'] = 'success') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastCounter.current += 1;
    setToast({ id: toastCounter.current, message, tone });
    toastTimer.current = setTimeout(() => setToast(null), 3600);
  }, []);

  const cacheKey = useCallback((userId: string | null) => `${KEYS.snapshot}/${userId ?? 'guest'}`, []);

  const loadFor = useCallback(async (repository: Repository, currentUser: AuthUser | null, lang: Language): Promise<void> => {
    const key = cacheKey(currentUser?.id ?? null);
    try {
      const snapshot = await readSnapshot(repository, currentUser);
      setData(snapshot);
      setOfflineCache(false);
      setLoadError(null);
      if (repository.mode === 'supabase') {
        AsyncStorage.setItem(key, JSON.stringify(snapshot)).catch(() => undefined);
      }
    } catch (error) {
      let restored = false;
      if (repository.mode === 'supabase') {
        try {
          const cached = await AsyncStorage.getItem(key);
          if (cached) {
            setData(JSON.parse(cached) as DataSnapshot);
            setOfflineCache(true);
            setLoadError(null);
            restored = true;
          }
        } catch {
          // ignore corrupt cache
        }
      }
      if (!restored) {
        setLoadError(error instanceof Error ? error.message : 'load_failed');
        if (repository.mode !== 'supabase') {
          setData(EMPTY_SNAPSHOT);
        }
      }
    }
    void lang;
  }, [cacheKey]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let storedLang: Language = 'ru';
      let storedTheme: ThemeMode = 'system';
      let onboarded = true;
      try {
        const [onboardingRaw, langRaw, themeRaw] = await Promise.all([
          AsyncStorage.getItem(KEYS.onboarding),
          AsyncStorage.getItem(KEYS.language),
          AsyncStorage.getItem(KEYS.theme),
        ]);
        onboarded = onboardingRaw === '1';
        if (isLanguage(langRaw)) storedLang = langRaw;
        if (isThemeMode(themeRaw)) storedTheme = themeRaw;
      } catch {
        // first launch or storage unavailable: use defaults
      }
      if (cancelled) return;
      setLanguageState(storedLang);
      setThemeModeState(storedTheme);
      setOnboardingDone(onboarded);

      const config = getRuntimeConfig();
      setMode(config.mode);
      let repository: Repository | null = null;
      try {
        repository = await createRepository(config);
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : 'repository_init_failed');
          setReady(true);
        }
        return;
      }
      if (cancelled) return;
      setRepo(repository);
      if (!repository) {
        setReady(true);
        return;
      }
      let session: AuthUser | null = null;
      try {
        session = await repository.getSession();
      } catch {
        session = null;
      }
      if (cancelled) return;
      setUser(session);
      await loadFor(repository, session, storedLang);
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [loadFor]);

  const refresh = useCallback(async () => {
    if (!repo) return;
    setRefreshing(true);
    try {
      let session = user;
      try {
        session = await repo.getSession();
      } catch {
        // keep the current user on a transient session refresh failure
      }
      setUser(session);
      await loadFor(repo, session, language);
    } finally {
      setRefreshing(false);
    }
  }, [repo, user, language, loadFor]);

  const completeOnboarding = useCallback(async () => {
    setOnboardingDone(true);
    try {
      await AsyncStorage.setItem(KEYS.onboarding, '1');
    } catch {
      // preference persistence is best-effort on restricted browsers
    }
  }, []);

  const setLanguage = useCallback(async (next: Language) => {
    setLanguageState(next);
    try {
      await AsyncStorage.setItem(KEYS.language, next);
    } catch {
      // ignore storage failure
    }
    if (repo && user) {
      setUser({ ...user, preferredLanguage: next });
      repo.updateProfile({ preferredLanguage: next }).catch(() => undefined);
    }
  }, [repo, user]);

  const setThemeMode = useCallback(async (next: ThemeMode) => {
    setThemeModeState(next);
    try {
      await AsyncStorage.setItem(KEYS.theme, next);
    } catch {
      // ignore storage failure
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    if (!repo) throw new RepoError('not_configured');
    const signedIn = await repo.signIn(email, password);
    setUser(signedIn);
    const preferred = signedIn.preferredLanguage;
    if (preferred && preferred !== language) {
      setLanguageState(preferred);
      AsyncStorage.setItem(KEYS.language, preferred).catch(() => undefined);
    }
    await loadFor(repo, signedIn, preferred || language);
    return signedIn;
  }, [repo, language, loadFor]);

  const signUp = useCallback(async (input: SignUpInput): Promise<AuthUser> => {
    if (!repo) throw new RepoError('not_configured');
    const created = await repo.signUp(input);
    setUser(created);
    await loadFor(repo, created, language);
    return created;
  }, [repo, language, loadFor]);

  const signOut = useCallback(async () => {
    if (!repo) return;
    const previousUser = user;
    try {
      await repo.signOut();
    } finally {
      setUser(null);
      if (previousUser) AsyncStorage.removeItem(cacheKey(previousUser.id)).catch(() => undefined);
      await loadFor(repo, null, language);
    }
  }, [repo, user, language, loadFor, cacheKey]);

  const updateProfile = useCallback(async (patch: Partial<Pick<AuthUser, 'fullName' | 'phone' | 'address' | 'avatarUrl' | 'preferredLanguage'>>) => {
    if (!repo) throw new RepoError('not_configured');
    const updated = await repo.updateProfile(patch);
    setUser(updated);
    await loadFor(repo, updated, language);
    return updated;
  }, [repo, language, loadFor]);

  const toggleFavorite = useCallback(async (productId: string): Promise<boolean> => {
    if (!repo) throw new RepoError('not_configured');
    const added = await repo.toggleFavorite(productId);
    const favorites = await repo.getFavorites();
    setData((previous) => ({ ...previous, favorites }));
    return added;
  }, [repo]);

  const isDark = themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';
  const theme = isDark ? darkTheme : lightTheme;

  const t = useCallback((key: TranslationKey, params?: TranslateParams) => translate(language, key, params), [language]);

  const value = useMemo<AppContextValue>(() => ({
    ready,
    refreshing,
    mode,
    repo,
    user,
    isStaff: isStaffRole(user?.role),
    isAdmin: user?.role === 'admin',
    language,
    setLanguage,
    themeMode,
    setThemeMode,
    theme,
    isDark,
    onboardingDone,
    completeOnboarding,
    data,
    offlineCache,
    loadError,
    refresh,
    signIn,
    signUp,
    signOut,
    updateProfile,
    toggleFavorite,
    t,
    notify,
    toast,
    clearToast,
  }), [
    ready, refreshing, mode, repo, user, language, setLanguage, themeMode, setThemeMode, theme, isDark,
    onboardingDone, completeOnboarding, data, offlineCache, loadError, refresh, signIn, signUp, signOut,
    updateProfile, toggleFavorite, t, notify, toast, clearToast,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
