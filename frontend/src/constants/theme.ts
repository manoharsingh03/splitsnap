export const Colors = {
  bg: '#080A0F',
  bgCard: '#0E1117',
  bgElevated: '#141820',
  bgGlass: 'rgba(14,17,23,0.85)',
  border: 'rgba(255,255,255,0.07)',
  borderActive: 'rgba(82,160,255,0.4)',

  blue: '#3B8EFF',
  blueBright: '#52A0FF',
  blueGlow: 'rgba(59,142,255,0.2)',
  blueDim: 'rgba(59,142,255,0.12)',

  green: '#00E5A0',
  greenDim: 'rgba(0,229,160,0.12)',
  red: '#FF4D6A',
  redDim: 'rgba(255,77,106,0.12)',
  amber: '#FFB020',
  amberDim: 'rgba(255,176,32,0.12)',
  purple: '#9F7AFF',

  white: '#FFFFFF',
  text: '#F0F2F7',
  textSecondary: '#8892A0',
  textTertiary: '#4A5568',
  textMuted: '#2D3748',

  shadow: 'rgba(0,0,0,0.6)',
};

export const Spacing = {
  xs: 4, sm: 8, md: 12, base: 16, lg: 20, xl: 24, xxl: 32, xxxl: 48,
};

export const Radius = {
  sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, full: 999,
};

export const Typography = {
  display: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 32, color: Colors.text },
  h1: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 26, color: Colors.text },
  h2: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 20, color: Colors.text },
  h3: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 17, color: Colors.text },
  body: { fontFamily: 'Inter_400Regular', fontSize: 15, color: Colors.text },
  bodyMd: { fontFamily: 'Inter_500Medium', fontSize: 15, color: Colors.text },
  bodyBold: { fontFamily: 'Inter_600SemiBold', fontSize: 15, color: Colors.text },
  caption: { fontFamily: 'Inter_400Regular', fontSize: 13, color: Colors.textSecondary },
  captionBold: { fontFamily: 'Inter_500Medium', fontSize: 13, color: Colors.textSecondary },
  mono: { fontFamily: 'SpaceMono_400Regular', fontSize: 14, color: Colors.text },
  label: { fontFamily: 'Inter_500Medium', fontSize: 11, color: Colors.textTertiary, letterSpacing: 0.8, textTransform: 'uppercase' },
};

export const Shadows = {
  sm: { shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 8, elevation: 3 },
  md: { shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 1, shadowRadius: 16, elevation: 6 },
  blue: { shadowColor: Colors.blue, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 20, elevation: 8 },
  green: { shadowColor: Colors.green, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 16, elevation: 6 },
};
