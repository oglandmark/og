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
  | 'marketplaceBorder',
  string
>>;

export type GlassControlTone =
  | 'gold'
  | 'secondary'
  | 'action'
  | 'selected'
  | 'destructive'
  | 'success'
  | 'warning'
  | 'marketplacePrimary'
  | 'marketplaceGold'
  | 'marketplaceSecondary';

/** Shared semantic control styles; the legacy `gold` tone is the blue primary action. */
export function glassControlStyle(
  colors: GlassColors,
  tone: GlassControlTone = 'secondary',
): ViewStyle {
  const navyGlass = {
    backgroundColor: colors.actionGlass ?? colors.action,
    borderColor: colors.actionGlassBorder ?? colors.action,
  };
  const surface = {
    gold: navyGlass,
    secondary: { backgroundColor: colors.secondary, borderColor: colors.border },
    action: navyGlass,
    selected: { backgroundColor: colors.selectionBackground, borderColor: colors.selectionBorder },
    destructive: navyGlass,
    success: navyGlass,
    warning: navyGlass,
    marketplacePrimary: {
      backgroundColor: colors.marketplaceBlue,
      borderColor: colors.marketplaceBlue,
    },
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
