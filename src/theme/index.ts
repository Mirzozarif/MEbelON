import type { OrderStatus } from '@/types';

/** Typography uses Noto Sans: clean Latin, Cyrillic and Tajik Cyrillic glyph coverage. */
export const fonts = {
  regular: 'NotoSans_400Regular',
  medium: 'NotoSans_500Medium',
  semibold: 'NotoSans_600SemiBold',
  bold: 'NotoSans_700Bold',
  extrabold: 'NotoSans_800ExtraBold',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 44,
} as const;

export const radius = {
  sm: 12,
  md: 18,
  lg: 24,
  xl: 30,
  pill: 999,
} as const;

export const lightTheme = {
  mode: 'light' as const,
  background: '#F3EFE7',
  backgroundAlt: '#E7E0D4',
  surface: 'rgba(255,255,255,0.58)',
  surfaceStrong: 'rgba(255,255,255,0.82)',
  surfaceSolid: '#FBF9F5',
  text: '#1A1815',
  textSecondary: '#6E675D',
  textTertiary: '#9B9388',
  border: 'rgba(255,255,255,0.78)',
  borderStrong: 'rgba(26,24,21,0.10)',
  divider: 'rgba(26,24,21,0.08)',
  primary: '#9C4E2C',
  primarySoft: 'rgba(156,78,44,0.12)',
  onPrimary: '#FFF8F1',
  secondary: '#56684E',
  secondarySoft: 'rgba(86,104,78,0.14)',
  success: '#357456',
  successSoft: 'rgba(53,116,86,0.14)',
  warning: '#A56A18',
  warningSoft: 'rgba(165,106,24,0.14)',
  danger: '#B23B37',
  dangerSoft: 'rgba(178,59,55,0.13)',
  info: '#356B9E',
  infoSoft: 'rgba(53,107,158,0.13)',
  overlay: 'rgba(20,16,12,0.44)',
  glassTint: 'rgba(255,255,255,0.50)',
  glassBorder: 'rgba(255,255,255,0.72)',
  tabBar: 'rgba(255,255,255,0.60)',
  input: 'rgba(255,255,255,0.58)',
  chip: 'rgba(255,255,255,0.52)',
  chipActive: '#1A1815',
  onChipActive: '#FFF9F2',
  shadow: '#3A2A1A',
  skeleton: 'rgba(26,24,21,0.08)',
  onImage: '#FFFFFF',
  onImageMuted: 'rgba(255,255,255,0.82)',
  imageScrim: 'rgba(14,11,9,0.52)',
  blobA: 'rgba(226,158,116,0.38)',
  blobB: 'rgba(140,164,132,0.34)',
  blobC: 'rgba(236,214,178,0.46)',
};

export type AppTheme = {
  [K in keyof typeof lightTheme]: K extends 'mode' ? 'light' | 'dark' : string;
};

export const darkTheme: AppTheme = {
  mode: 'dark',
  background: '#0E0E0C',
  backgroundAlt: '#171612',
  surface: 'rgba(31,30,27,0.60)',
  surfaceStrong: 'rgba(42,40,36,0.86)',
  surfaceSolid: '#1B1A17',
  text: '#F5F1E8',
  textSecondary: '#B8B0A5',
  textTertiary: '#8C857A',
  border: 'rgba(255,255,255,0.12)',
  borderStrong: 'rgba(255,255,255,0.20)',
  divider: 'rgba(255,255,255,0.09)',
  primary: '#E59364',
  primarySoft: 'rgba(229,147,100,0.16)',
  onPrimary: '#21130B',
  secondary: '#A5BC98',
  secondarySoft: 'rgba(165,188,152,0.16)',
  success: '#72C297',
  successSoft: 'rgba(114,194,151,0.16)',
  warning: '#E0A94B',
  warningSoft: 'rgba(224,169,75,0.16)',
  danger: '#EF7C76',
  dangerSoft: 'rgba(239,124,118,0.16)',
  info: '#86B6E6',
  infoSoft: 'rgba(134,182,230,0.16)',
  overlay: 'rgba(0,0,0,0.55)',
  glassTint: 'rgba(32,30,27,0.48)',
  glassBorder: 'rgba(255,255,255,0.14)',
  tabBar: 'rgba(28,27,24,0.66)',
  input: 'rgba(255,255,255,0.07)',
  chip: 'rgba(255,255,255,0.07)',
  chipActive: '#F5F1E8',
  onChipActive: '#1A1815',
  shadow: '#000000',
  skeleton: 'rgba(255,255,255,0.08)',
  onImage: '#FFFFFF',
  onImageMuted: 'rgba(255,255,255,0.80)',
  imageScrim: 'rgba(0,0,0,0.58)',
  blobA: 'rgba(156,84,54,0.26)',
  blobB: 'rgba(74,96,68,0.24)',
  blobC: 'rgba(104,86,56,0.22)',
};

export type StatusTone = 'info' | 'warning' | 'primary' | 'success' | 'secondary' | 'danger';

export function toneColors(theme: AppTheme, tone: StatusTone): { fg: string; bg: string } {
  switch (tone) {
    case 'info':
      return { fg: theme.info, bg: theme.infoSoft };
    case 'warning':
      return { fg: theme.warning, bg: theme.warningSoft };
    case 'primary':
      return { fg: theme.primary, bg: theme.primarySoft };
    case 'success':
      return { fg: theme.success, bg: theme.successSoft };
    case 'danger':
      return { fg: theme.danger, bg: theme.dangerSoft };
    case 'secondary':
    default:
      return { fg: theme.secondary, bg: theme.secondarySoft };
  }
}

export function statusTone(status: OrderStatus): StatusTone {
  switch (status) {
    case 'new':
      return 'info';
    case 'consultation':
    case 'measurement':
      return 'warning';
    case 'completed':
      return 'success';
    case 'design_approval':
    case 'production':
    case 'ready':
    case 'installation':
      return 'primary';
    default:
      return 'secondary';
  }
}

/** Max content width keeps the mobile-first layout readable on tablets and desktop web. */
export const CONTENT_MAX_WIDTH = 760;
export const TAB_BAR_MAX_WIDTH = 580;
