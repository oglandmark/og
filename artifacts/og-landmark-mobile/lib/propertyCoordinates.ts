export type PropertyCoordinateSource = {
  lat?: number | null;
  lng?: number | null;
  coordinatesProvided?: boolean;
  location?: {
    latitude?: number | null;
    longitude?: number | null;
  } | null;
};

export type PropertyCoordinates = {
  latitude: number;
  longitude: number;
};

function hasValidCoords(latitude?: number | null, longitude?: number | null): boolean {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    !(latitude === 0 && longitude === 0) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function getPropertyCoordinates(property: PropertyCoordinateSource): PropertyCoordinates | null {
  if (property.coordinatesProvided === false) return null;

  const locationLatitude = property.location?.latitude;
  const locationLongitude = property.location?.longitude;
  const hasCompleteStructuredPair = Number.isFinite(locationLatitude)
    && Number.isFinite(locationLongitude);
  if (hasCompleteStructuredPair) {
    return hasValidCoords(locationLatitude, locationLongitude)
      ? { latitude: locationLatitude!, longitude: locationLongitude! }
      : null;
  }

  return hasValidCoords(property.lat, property.lng)
    ? { latitude: property.lat!, longitude: property.lng! }
    : null;
}

export function formatPropertyCoordinates(coordinates: PropertyCoordinates): string {
  return `${coordinates.latitude.toFixed(7)}, ${coordinates.longitude.toFixed(7)}`;
}
