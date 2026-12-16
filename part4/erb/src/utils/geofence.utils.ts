export interface GeofenceCheckResult {
  distanceMeters: number;
  isWithinRadius: boolean;
  radiusMeters: number;
}

/**
 * Calculates the great-circle distance between two GPS points using the Haversine formula.
 * @returns Distance in meters
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Radius of Earth in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const radLat1 = (lat1 * Math.PI) / 180;
  const radLat2 = (lat2 * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(radLat1) * Math.cos(radLat2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c * 100) / 100;
}

/**
 * Verifies if an employee's GPS location is within a given target work location radius.
 */
export function verifyGeofence(
  employeeLat: number,
  employeeLng: number,
  targetLat: number,
  targetLng: number,
  radiusMeters: number = 500
): GeofenceCheckResult {
  const distanceMeters = calculateHaversineDistance(
    employeeLat,
    employeeLng,
    targetLat,
    targetLng
  );

  return {
    distanceMeters,
    isWithinRadius: distanceMeters <= radiusMeters,
    radiusMeters,
  };
}
