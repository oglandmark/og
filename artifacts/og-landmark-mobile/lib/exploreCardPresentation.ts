export type ExploreCardPropertyData = {
  address?: string | null;
  city?: string | null;
  type?: string | null;
  status?: string | null;
  area?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  landSize?: string | null;
  amenities?: string[] | null;
  location?: {
    address?: string;
    streetAddress?: string;
    city?: string;
    district?: string;
    tehsil?: string;
    locality?: string;
    areaLabel?: string;
    province?: string;
    country?: string;
  } | null;
  locationDetails?: {
    province?: string;
    district?: string;
    tehsil?: string;
    village?: string;
  } | null;
  agriDetails?: {
    soilType?: string;
    mainCrop?: string;
    nehriWater?: boolean;
    tubeWell?: boolean;
  } | null;
};

export type ExplorePropertyFact = {
  key: string;
  label: string;
  icon: string;
};

function normalizeAddressPart(value: string): string {
  return value
    .toLocaleLowerCase()
    .replace(/\b(city|district|tehsil|province)\b/g, '')
    .replace(/[.,\s]+/g, ' ')
    .trim();
}

export function getCompletePropertyAddress(property: ExploreCardPropertyData): string {
  const baseAddress = [property.location?.address, property.location?.streetAddress, property.address]
    .map((part) => part?.trim() ?? '')
    .filter(Boolean)
    .sort((left, right) => right.length - left.length)[0] ?? '';
  const candidates = [
    property.location?.areaLabel,
    ...baseAddress.split(','),
    property.location?.locality,
    property.locationDetails?.village,
    property.location?.tehsil ?? property.locationDetails?.tehsil,
    property.location?.district ?? property.locationDetails?.district,
    property.location?.city,
    property.city,
    property.location?.province ?? property.locationDetails?.province,
    property.location?.country,
  ];
  const parts: string[] = [];
  const normalizedParts: string[] = [];

  for (const candidate of candidates) {
    const part = candidate?.trim().replace(/\s+/g, ' ');
    if (!part) continue;
    const normalized = normalizeAddressPart(part);
    if (!normalized || normalizedParts.some((existing) => existing === normalized || existing.includes(normalized) || normalized.includes(existing))) {
      continue;
    }
    parts.push(part);
    normalizedParts.push(normalized);
  }

  return parts.join(', ') || property.city?.trim() || 'Location not provided';
}

export function getPropertyCardLocation(property: ExploreCardPropertyData): string {
  const areaLabel = property.location?.areaLabel?.trim();
  const city = property.location?.city?.trim() || property.city?.trim() || '';
  if (!areaLabel) return city || 'Location not provided';
  if (!city || normalizeAddressPart(areaLabel).includes(normalizeAddressPart(city))) return areaLabel;
  return `${areaLabel}, ${city}`;
}

export function getExplorePropertyFacts(
  property: ExploreCardPropertyData,
  areaLabel: string,
  limit = 4,
): ExplorePropertyFact[] {
  const facts: ExplorePropertyFact[] = [];
  const seen = new Set<string>();
  const add = (key: string, label?: string | null, icon = 'check') => {
    const cleanLabel = label?.trim();
    if (!cleanLabel || facts.length >= limit || seen.has(cleanLabel.toLocaleLowerCase())) return;
    seen.add(cleanLabel.toLocaleLowerCase());
    facts.push({ key, label: cleanLabel, icon });
  };

  if (property.area && property.area > 0) add('area', areaLabel, 'maximize');

  const isAgricultural = /agriculture|farm/i.test(property.type ?? '') || Boolean(property.agriDetails);
  if (isAgricultural) {
    add('crop', property.agriDetails?.mainCrop, 'sun');
    add('soil', property.agriDetails?.soilType ? `${property.agriDetails.soilType} soil` : undefined, 'layers');
    if (property.agriDetails?.nehriWater) add('canal-water', 'Canal water', 'droplet');
    if (property.agriDetails?.tubeWell) add('tube-well', 'Tube well', 'droplet');
  } else {
    if (property.bedrooms && property.bedrooms > 0) add('bedrooms', `${property.bedrooms} beds`, 'home');
    if (property.bathrooms && property.bathrooms > 0) add('bathrooms', `${property.bathrooms} baths`, 'droplet');
  }

  if ((!property.area || property.area <= 0) && property.landSize) add('land-size', property.landSize, 'maximize');
  for (const amenity of property.amenities ?? []) {
    add(`amenity-${amenity.toLocaleLowerCase()}`, amenity, 'check');
    if (facts.length >= limit) break;
  }
  add('status', property.status, 'tag');
  add('type', property.type, 'home');

  return facts.slice(0, limit);
}
