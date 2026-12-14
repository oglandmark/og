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

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#001F3F',
    tint: '#3399FF',

    // Core surfaces
    background: '#F4F8FC',
    foreground: '#001F3F',

    // Cards / elevated surfaces
    card: '#FFFFFF',
    cardForeground: '#001F3F',
    glassCard: '#FFFFFFF5',
    glassBorder: '#D5E3EF',
    glassOverlay: '#FFFFFF80',
    mapGlass: 'rgba(244, 248, 252, 0.92)',
    mapGlassBorder: 'rgba(0, 51, 102, 0.18)',
    mapGlassPanel: 'rgba(244, 248, 252, 0.94)',
    mapGlassPanelBorder: 'rgba(0, 51, 102, 0.20)',

    // Brand hierarchy: deep navy structure, clear blue action, sky accents.
    primary: '#003366',
    primaryForeground: '#FFFFFF',

    action: '#0047AB',
    actionDeep: '#001F3F',
    actionSoft: '#3399FF',
    actionForeground: '#FFFFFF',
    actionPressed: '#003366',
    primaryAction: '#0066CC',
    primaryActionForeground: '#FFFFFF',
    // Compatibility aliases now resolve to the requested blue identity.
    gold: '#0066CC',
    goldForeground: '#FFFFFF',
    goldGlass: '#0066CCB8',
    goldGlassBorder: '#3399FF',
    teal: '#0066CC',
    tealForeground: '#FFFFFF',
    tealSoft: '#E4F3FF',
    actionGlass: '#001F3FE6',
    actionGlassStrong: '#001F3FF2',
    popupScrim: '#001F3FB8',
    actionGlassSoft: '#00336618',
    actionGlassBorder: '#FFFFFF55',
    actionGlassHighlight: '#FFFFFF24',
    actionGlow: '#66CCFF',
    splashBackground: '#001F3F',
    splashNavy: '#001F3F',
    splashGlow: '#0047AB',
    splashTeal: '#3399FF',
    splashMint: '#66CCFF',
    splashGold: '#66CCFF',
    splashWhite: '#FFFFFF',
    splashMuted: '#C3D8EA',
    authFieldSurface: '#F4F8FC',
    authBorder: '#C8D9E8',
    authMuted: '#49647D',
    authGoldText: '#003366',
    authGoldHighlight: '#66CCFF',
    authGoldShadow: '#0047AB',

    // Editorial surfaces used for quiet hierarchy and premium depth
    surfaceRaised: '#FFFFFF',
    surfaceTint: '#EAF3FA',
    surfaceDeep: '#001F3F',
    shadow: '#001F3F',
    focusRing: '#0066CC',

    // Premium selected-state treatment for category/filter/tab/chip controls
    selectionBackground: '#C8E7FF',
    selectionTint: '#C8E7FF',
    selectionBorder: '#3399FF',
    selectionForeground: '#003366',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#EAF3FA',
    secondaryForeground: '#001F3F',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#E7F0F7',
    mutedForeground: '#526B82',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#DCEEFF',
    accentForeground: '#003366',

    // Destructive actions (delete, error states)
    destructive: '#b94b42',
    destructiveForeground: '#ffffff',
    success: '#0F766E',
    successForeground: '#ffffff',
    warning: '#b9822b',
    warningForeground: '#ffffff',

    // Borders and input outlines
    border: '#D5E3EF',
    input: '#9CB6CB',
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
