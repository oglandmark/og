export type ExploreMapCenter = {
  latitude: number;
  longitude: number;
};

// Preserve the former Explore fallback when no registered Sahiwal Division
// city is available for the current account.
export const DEFAULT_EXPLORE_MAP_CENTER: ExploreMapCenter = {
  latitude: 30.8105,
  longitude: 73.4597,
};

const SahiwalDivisionCityCenters = new Map<string, ExploreMapCenter>([
  ['okara', { latitude: 30.8077, longitude: 73.4561 }],
  ['okara city', { latitude: 30.8077, longitude: 73.4561 }],
  ['depalpur', { latitude: 30.6698, longitude: 73.6554 }],
  ['depalpur city', { latitude: 30.6698, longitude: 73.6554 }],
  ['dipalpur', { latitude: 30.6698, longitude: 73.6554 }],
  ['renala khurd', { latitude: 30.8895, longitude: 73.5986 }],
  ['renala khurd city', { latitude: 30.8895, longitude: 73.5986 }],
  ['hujra shah muqeem', { latitude: 30.7417, longitude: 73.8238 }],
  ['basirpur', { latitude: 30.5802, longitude: 73.8317 }],
  ['haveli lakha', { latitude: 30.4508, longitude: 73.6936 }],
  ['sahiwal', { latitude: 30.6682, longitude: 73.1114 }],
  ['sahiwal city', { latitude: 30.6682, longitude: 73.1114 }],
  ['chichawatni', { latitude: 30.5300, longitude: 72.6910 }],
  ['pakpattan', { latitude: 30.3410, longitude: 73.3861 }],
  ['pakpattan sharif', { latitude: 30.3410, longitude: 73.3861 }],
  ['arifwala', { latitude: 30.2918, longitude: 73.0735 }],
  ['arif wala', { latitude: 30.2918, longitude: 73.0735 }],
]);

export function getExploreRegisteredCityCenter(city?: string | null): ExploreMapCenter | null {
  const normalizedCity = city?.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!normalizedCity) return null;
  return SahiwalDivisionCityCenters.get(normalizedCity) ?? null;
}
