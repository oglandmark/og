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
    tint: '#001F3F',

    // Core surfaces
    background: '#F7F2E5',
    foreground: '#001F3F',

    // Cards / elevated surfaces
    card: '#FFFDF7',
    cardForeground: '#001F3F',
    glassCard: '#FFFDF7F5',
    glassBorder: '#E2D6BA',
    glassOverlay: '#FFFFFF80',
    mapGlass: 'rgba(255, 253, 247, 0.92)',
    mapGlassBorder: 'rgba(214, 163, 58, 0.18)',
    mapGlassPanel: 'rgba(255, 253, 247, 0.94)',
    mapGlassPanelBorder: 'rgba(214, 163, 58, 0.20)',

    // Brand hierarchy: cream surfaces, navy structure and accents, gold highlights.
    primary: '#001F3F',
    primaryForeground: '#FFFFFF',

    action: '#001F3F',
    actionDeep: '#001F3F',
    actionSoft: '#003366',
    actionForeground: '#FFFFFF',
    actionPressed: '#003366',
    primaryAction: '#D6A33A',
    primaryActionForeground: '#001F3F',
    gold: '#D6A33A',
    goldForeground: '#001F3F',
    goldGlass: '#D6A33AB8',
    goldGlassBorder: '#001F3F',
    teal: '#001F3F',
    tealForeground: '#FFFFFF',
    tealSoft: '#EAF0F7',
    actionGlass: '#001F3FE6',
    actionGlassStrong: '#001F3FF2',
    popupScrim: '#001F3FB8',
    actionGlassSoft: '#D6A33A18',
    actionGlassBorder: '#D6A33A66',
    actionGlassHighlight: '#FFFFFF24',
    actionGlow: '#E8C97E',
    splashBackground: '#F7F2E5',
    splashNavy: '#001F3F',
    splashGlow: '#FFFDF7',
    splashTeal: '#19C3B1',
    splashMint: '#7FE0D4',
    splashGold: '#D6A33A',
    splashWhite: '#FFFFFF',
    splashMuted: '#E6DECA',
    authFieldSurface: '#FFFDF7',
    authBorder: '#DCCB9F',
    authMuted: '#5B5A54',
    authGoldText: '#001F3F',
    authGoldHighlight: '#D6A33A',
    authGoldShadow: '#001F3F',

    // Editorial surfaces used for quiet hierarchy and premium depth
    surfaceRaised: '#FFFDF7',
    surfaceTint: '#F7F2E5',
    surfaceDeep: '#001F3F',
    shadow: '#001F3F',
    focusRing: '#001F3F',

    // Navy selected-state treatment with dark text for accessible contrast.
    selectionBackground: '#EAF0F7',
    selectionTint: '#EAF0F7',
    selectionBorder: '#001F3F',
    selectionForeground: '#001F3F',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#FFFDF7',
    secondaryForeground: '#001F3F',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#F0EDE6',
    mutedForeground: '#5B5A54',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#F6EDDA',
    accentForeground: '#001F3F',

    // Destructive actions (delete, error states)
    destructive: '#b94b42',
    destructiveForeground: '#ffffff',
    success: '#0F766E',
    successForeground: '#ffffff',
    warning: '#b9822b',
    warningForeground: '#ffffff',

    // Borders and input outlines
    border: '#E2D6BA',
    input: '#A58B51',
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
