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
  | 'shadow',
  string
>>;

export type GlassControlTone = 'gold' | 'secondary' | 'action' | 'selected' | 'destructive' | 'success' | 'warning';

/** Shared translucent navy-glass surface for branded interactive controls. */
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
  }[tone];
  return {
    ...surface,
    borderWidth: 1,
  };
}
