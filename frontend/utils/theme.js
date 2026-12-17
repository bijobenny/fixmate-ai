import { Platform } from 'react-native';

export const COLORS = {
  // Deep Midnight Navy / Charcoal Backgrounds
  bgPrimary: '#070B14',
  bgSecondary: '#0C1222',
  bgElevated: '#111A2E',
  bgSurface: '#152038',

  // Glassmorphism & Borders
  glass: 'rgba(17, 26, 46, 0.78)',
  glassLight: 'rgba(26, 39, 68, 0.65)',
  border: 'rgba(148, 163, 184, 0.14)',
  borderStrong: 'rgba(148, 163, 184, 0.25)',
  borderFocus: 'rgba(124, 92, 255, 0.65)',

  // Accents (Electric Violet, Soft Blue, Cyan, Emerald)
  violet: '#7C5CFF',
  violetSoft: 'rgba(124, 92, 255, 0.16)',
  blue: '#3B82F6',
  blueSoft: 'rgba(59, 130, 246, 0.16)',
  cyan: '#22D3EE',
  cyanSoft: 'rgba(34, 211, 238, 0.15)',
  emerald: '#10B981',
  emeraldSoft: 'rgba(16, 185, 129, 0.16)',
  amber: '#F59E0B',
  amberSoft: 'rgba(245, 158, 11, 0.15)',
  rose: '#F43F5E',
  roseSoft: 'rgba(244, 63, 94, 0.16)',

  // Legacy aliases preserved for compatibility
  primary: '#0B1120',
  primaryLight: '#3B82F6',
  secondary: '#7C5CFF',
  accent: '#22D3EE',
  background: '#070B14',
  card: '#111A2E',
  surfaceAlt: '#152038',
  success: '#10B981',
  successSoft: 'rgba(16, 185, 129, 0.16)',
  warning: '#F59E0B',
  warningSoft: 'rgba(245, 158, 11, 0.15)',
  danger: '#F43F5E',
  dangerSoft: 'rgba(244, 63, 94, 0.16)',

  // Text Hierarchy
  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  white: '#FFFFFF',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const RADII = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const SHADOWS = {
  card: Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.3,
      shadowRadius: 20,
    },
    android: { elevation: 6 },
    default: {
      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.32)',
    },
  }),
  glow: Platform.select({
    ios: {
      shadowColor: '#7C5CFF',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.38,
      shadowRadius: 16,
    },
    android: { elevation: 8 },
    default: {
      boxShadow: '0 8px 26px rgba(124, 92, 255, 0.35)',
    },
  }),
};

export const CATEGORIES = [
  {
    id: 'computer',
    label: 'Computer',
    icon: 'laptop',
    color: '#3B82F6',
    gradient: ['rgba(59, 130, 246, 0.20)', 'rgba(17, 26, 46, 0.90)'],
    softBg: 'rgba(59, 130, 246, 0.16)',
    description: 'Slow PC, BSOD, thermal throttling & boot loops',
  },
  {
    id: 'network',
    label: 'Network',
    icon: 'wifi',
    color: '#22D3EE',
    gradient: ['rgba(34, 211, 238, 0.18)', 'rgba(17, 26, 46, 0.90)'],
    softBg: 'rgba(34, 211, 238, 0.15)',
    description: 'Wi-Fi drops, DNS errors & connectivity issues',
  },
  {
    id: 'printer',
    label: 'Printer',
    icon: 'printer',
    color: '#A78BFA',
    gradient: ['rgba(124, 92, 255, 0.20)', 'rgba(17, 26, 46, 0.90)'],
    softBg: 'rgba(124, 92, 255, 0.16)',
    description: 'Printer offline, spooler locks & paper jams',
  },
  {
    id: 'mobile',
    label: 'Mobile',
    icon: 'cellphone',
    color: '#10B981',
    gradient: ['rgba(16, 185, 129, 0.18)', 'rgba(17, 26, 46, 0.90)'],
    softBg: 'rgba(16, 185, 129, 0.16)',
    description: 'Overheating, battery drain, crashes & Bluetooth',
  },
  {
    id: 'software',
    label: 'Software',
    icon: 'layers-outline',
    color: '#F59E0B',
    gradient: ['rgba(245, 158, 11, 0.18)', 'rgba(17, 26, 46, 0.90)'],
    softBg: 'rgba(245, 158, 11, 0.15)',
    description: 'App freezes, missing DLLs & update failures',
  },
  {
    id: 'programming',
    label: 'Programming',
    icon: 'code-braces',
    color: '#60A5FA',
    gradient: ['rgba(96, 165, 250, 0.20)', 'rgba(17, 26, 46, 0.90)'],
    softBg: 'rgba(96, 165, 250, 0.16)',
    description: 'Python errors, FastAPI CORS & Metro bundler',
  },
];

export const EXAMPLE_QUERIES = [
  {
    text: 'Wi-Fi connected but no internet.',
    category: 'network',
  },
  {
    text: 'Laptop running slowly.',
    category: 'computer',
  },
  {
    text: 'Printer showing offline.',
    category: 'printer',
  },
  {
    text: 'Python ModuleNotFoundError.',
    category: 'programming',
  },
];
