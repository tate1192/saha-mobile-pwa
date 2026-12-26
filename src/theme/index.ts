export type ThemeMode = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

export interface AppColors {
  primary: string;
  primaryDark: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  muted: string;
  border: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  dangerText: string;
  info: string;
  infoSoft: string;
  white: string;
  black: string;
  overlay: string;
  inputBackground: string;
  shadow: string;
}

export const lightColors: AppColors = {
  primary: '#0F766E',
  primaryDark: '#115E59',
  primarySoft: '#CCFBF1',
  onPrimary: '#FFFFFF',
  accent: '#F59E0B',
  background: '#F4F6F8',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAFC',
  text: '#0F172A',
  muted: '#5B6B82',
  border: '#E2E8F0',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',
  dangerText: '#B91C1C',
  info: '#1D4ED8',
  infoSoft: '#DBEAFE',
  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(15, 23, 42, 0.45)',
  inputBackground: '#FFFFFF',
  shadow: '#0F172A',
};

export const darkColors: AppColors = {
  primary: '#0F766E',
  primaryDark: '#5EEAD4',
  primarySoft: '#134E4A',
  onPrimary: '#FFFFFF',
  accent: '#FBBF24',
  background: '#0B1220',
  surface: '#111827',
  surfaceAlt: '#0F172A',
  text: '#E5E7EB',
  muted: '#94A3B8',
  border: '#1F2937',
  success: '#4ADE80',
  successSoft: '#14532D',
  warning: '#FBBF24',
  warningSoft: '#78350F',
  danger: '#B91C1C',
  dangerSoft: '#7F1D1D',
  dangerText: '#F87171',
  info: '#60A5FA',
  infoSoft: '#1E3A8A',
  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(0, 0, 0, 0.6)',
  inputBackground: '#0F172A',
  shadow: '#000000',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const shadow = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.08,
  shadowRadius: 8,
  elevation: 2,
} as const;