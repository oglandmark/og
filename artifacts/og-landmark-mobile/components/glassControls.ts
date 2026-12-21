import type { ViewStyle } from 'react-native';

type GlassColors = object & Partial<Record<
  | 'primaryAction'
  | 'gold'
  | 'secondary'
  | 'border'
  | 'action'
  | 'goldGlass'
  | 'goldGlassBorder'
  | 'glassOverlay'
  | 'glassBorder'
  | 'actionGlass'
  | 'actionGlassBorder'
  | 'actionGlassHighlight'
  | 'actionGlassSoft'
  | 'selectionBackground'
  | 'selectionBorder'
  | 'destructive'
  | 'destructiveForeground'
  | 'success'
  | 'successForeground'
  | 'warning'
  | 'warningForeground'
  | 'shadow'
  | 'marketplaceBlue'
  | 'marketplaceGold'
  | 'marketplaceSurface'
  | 'marketplaceBorder'
  | 'marketplaceNavy'
  | 'authActionStart',
  string
>>;

export type GlassControlTone =
  | 'gold'
  | 'secondary'
  | 'action'
  | 'utility'
  | 'selected'
  | 'destructive'
  | 'success'
  | 'warning'
  | 'marketplacePrimary'
  | 'marketplaceGold'
  | 'marketplaceSecondary';

/** Shared shadow used by the app's primary CTA buttons. */
export function primaryCtaShadowStyle(colors: GlassColors): ViewStyle {
  return {
    shadowColor: colors.marketplaceNavy ?? colors.shadow ?? colors.action,
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  };
}

/** Shared semantic control styles; the legacy `gold` tone is the blue primary action. */
export function glassControlStyle(
  colors: GlassColors,
  tone: GlassControlTone = 'secondary',
): ViewStyle {
  const primaryActionColor = colors.authActionStart ?? colors.action;
  const primaryAction = {
    backgroundColor: primaryActionColor,
    borderColor: primaryActionColor,
    ...primaryCtaShadowStyle(colors),
  };
  const navyGlass = {
    backgroundColor: colors.actionGlass ?? colors.action,
    borderColor: colors.actionGlassBorder ?? colors.action,
  };
  const surface = {
    gold: primaryAction,
    secondary: { backgroundColor: colors.secondary, borderColor: colors.border },
    action: primaryAction,
    utility: navyGlass,
    selected: { backgroundColor: colors.selectionBackground, borderColor: colors.selectionBorder },
    destructive: navyGlass,
    success: navyGlass,
    warning: navyGlass,
    marketplacePrimary: primaryAction,
    marketplaceGold: {
      backgroundColor: colors.marketplaceGold,
      borderColor: colors.marketplaceGold,
    },
    marketplaceSecondary: {
      backgroundColor: colors.marketplaceSurface,
      borderColor: colors.marketplaceBorder,
    },
  }[tone];
  return {
    ...surface,
    borderWidth: 1,
  };
}
