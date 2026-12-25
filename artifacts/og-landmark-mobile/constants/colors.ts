/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const marketplaceCanvas = '#F3F5F9';

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#001F3F',
    tint: '#001F3F',

    // Shared app surfaces now mirror the Homepage marketplace palette.
    background: marketplaceCanvas,
    foreground: '#001F3F',

    // Cards / elevated surfaces
    card: '#FFFFFF',
    cardForeground: '#001F3F',
    glassCard: '#FFFFFFF5',
    glassBorder: '#E5ECF4',
    glassOverlay: '#FFFFFF80',
    mapGlass: 'rgba(255, 255, 255, 0.92)',
    mapGlassBorder: 'rgba(229, 236, 244, 0.9)',
    mapGlassPanel: 'rgba(255, 255, 255, 0.96)',
    mapGlassPanelBorder: 'rgba(229, 236, 244, 1)',

    // Blue is the shared action color, with navy reserved for brand depth.
    primary: '#0047AB',
    primaryForeground: '#FFFFFF',

    action: '#0047AB',
    actionDeep: '#00377F',
    actionSoft: '#E9F0F9',
    actionForeground: '#FFFFFF',
    actionPressed: '#003881',
    primaryAction: '#0047AB',
    primaryActionForeground: '#FFFFFF',
    gold: '#F2B84B',
    goldForeground: '#3B2A05',
    goldGlass: '#F2B84B22',
    goldGlassBorder: '#F2B84B66',
    teal: '#0047AB',
    tealForeground: '#FFFFFF',
    tealSoft: '#E9F0F9',
    actionGlass: '#0047ABCC',
    actionGlassStrong: '#0047ABF0',
    popupScrim: '#001F3FB8',
    actionGlassSoft: '#0047AB18',
    actionGlassBorder: '#0047AB66',
    actionGlassHighlight: '#FFFFFF3D',
    actionGlow: '#E3EDFA',
    splashBackground: '#004D91',
    splashGradientTop: '#004D91',
    splashGradientMid: '#013D7C',
    splashGradientBottom: '#011748',
    splashNavy: '#001F3F',
    splashGlow: '#FFFDF7',
    splashTeal: '#001F3F',
    splashMint: '#001F3F',
    splashGold: '#001F3F',
    splashWhite: '#FFFDF7',
    splashMuted: '#F7F2E5',
    authFieldSurface: '#F7F9FC',
    authBorder: '#E5ECF4',
    authMuted: '#65788F',
    authGoldText: '#001F3F',
    authGoldHighlight: '#001F3F',
    authGoldShadow: '#001F3F',

    // Light neutral surfaces and blue accents keep content easy to scan.
    surfaceRaised: '#FFFFFF',
    surfaceTint: '#F3F5F9',
    surfaceDeep: '#001F3F',
    shadow: '#001F3F',
    focusRing: '#0047AB',

    // Selected states use a pale blue surface with navy text and blue outlines.
    selectionBackground: '#E9F0F9',
    selectionTint: '#E9F0F9',
    selectionBorder: '#0047AB',
    selectionForeground: '#001F3F',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#FFFFFF',
    secondaryForeground: '#001F3F',

    // Muted elements use the cool blue-gray Homepage neutrals.
    muted: '#E8EEF6',
    mutedForeground: '#65788F',

    // Accent highlights use pale blue and clear blue iconography.
    accent: '#E9F0F9',
    accentForeground: '#0047AB',

    // Statuses remain distinguishable by labels and icons, not extra hues.
    destructive: '#001F3F',
    destructiveForeground: '#FFFFFF',
    success: '#0047AB',
    successForeground: '#FFFFFF',
    warning: '#3B2A05',
    warningForeground: '#F2B84B',

    // Borders and inputs use the Homepage's quiet blue-gray outline.
    border: '#E5ECF4',
    input: '#E5ECF4',

    // Shared Homepage palette tokens for screens that need direct palette
    // access, such as marketplace cards, maps, and promotional surfaces.
    marketplaceNavy: '#001F3F',
    marketplaceBlue: '#0047AB',
    marketplaceGold: '#F2B84B',
    marketplaceMuted: '#65788F',
    marketplaceCanvas,
    marketplaceSurface: '#FFFFFF',
    marketplaceInput: '#F7F9FC',
    marketplaceSegment: '#E8EEF6',
    marketplaceBorder: '#E5ECF4',
    marketplaceGlow: '#E3EDFA',
    marketplaceLightBlue: '#E9F0F9',
    marketplaceGoldForeground: '#3B2A05',
    marketplaceWhatsApp: '#20C875',
    marketplaceWhatsAppSoft: '#E7F8EF',
    marketplaceHeroMid: 'rgba(0, 71, 171, 0.55)',
    marketplaceHeroBottom: 'rgba(0, 31, 63, 0.92)',
    marketplacePhotoOverlay: 'rgba(0, 31, 63, 0.72)',
    marketplaceDrawerHeroTop: '#1A63C8',
    marketplaceDrawerHeroMid: '#074EAE',
    marketplaceDrawerHeroBottom: '#001F3F',
    marketplaceDrawerHeroGlass: 'rgba(255, 255, 255, 0.14)',
    marketplaceDrawerHeroBorder: 'rgba(255, 255, 255, 0.23)',
    marketplaceDrawerScrim: 'rgba(0, 31, 63, 0.58)',

    // Login reference colors sampled from the supplied screen.
    authHeroTop: '#1A63C8',
    authHeroUpper: '#074EAE',
    authHeroLower: '#003881',
    authHeroBottom: '#00306F',
    authHeroSubtitle: '#FFFFFFD6',
    authActionStart: '#0060C0',
    authActionMid: '#00377F',
    authActionEnd: '#00254B',
    authGoogleBrand: '#EA4537',
    authPasswordSurface: '#F1F5FB',
  },

  // Shared layout tokens. Keeping these beside the semantic palette prevents
  // screen-level style drift as new mobile flows are added.
  radius: 16,
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },
  radii: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 22,
    pill: 999,
  },
  typography: {
    caption: 11,
    label: 12,
    body: 14,
    bodyLarge: 16,
    screenTitle: 22,
    display: 32,
  },
  controlHeight: 48,
};

export default colors;
