const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

/**
 * Encodes (lat, lng) into a standard base32 geohash string.
 */
export function encodeGeohash(lat: number, lng: number, precision = 9): string {
  let idx = 0;
  let bit = 0;
  let evenBit = true;
  let geohash = '';

  let latMin = -90;
  let latMax = 90;
  let lonMin = -180;
  let lonMax = 180;

  while (geohash.length < precision) {
    if (evenBit) {
      const lonMid = (lonMin + lonMax) / 2;
      if (lng >= lonMid) {
        idx = idx * 2 + 1;
        lonMin = lonMid;
      } else {
        idx = idx * 2;
        lonMax = lonMid;
      }
    } else {
      const latMid = (latMin + latMax) / 2;
      if (lat >= latMid) {
        idx = idx * 2 + 1;
        latMin = latMid;
      } else {
        idx = idx * 2;
        latMax = latMid;
      }
    }

    evenBit = !evenBit;

    if (++bit === 5) {
      geohash += BASE32.charAt(idx);
      bit = 0;
      idx = 0;
    }
  }

  return geohash;
}

interface GeoBounds {
  sw: { lat: number; lng: number };
  ne: { lat: number; lng: number };
}

export function decodeGeohashBounds(geohash: string): GeoBounds {
  let evenBit = true;
  let latMin = -90;
  let latMax = 90;
  let lonMin = -180;
  let lonMax = 180;

  const normalized = geohash.toLowerCase();
  for (let i = 0; i < normalized.length; i += 1) {
    const chr = normalized.charAt(i);
    const idx = BASE32.indexOf(chr);
    if (idx === -1) break;

    for (let n = 4; n >= 0; n -= 1) {
      const bitN = (idx >> n) & 1;
      if (evenBit) {
        const lonMid = (lonMin + lonMax) / 2;
        if (bitN === 1) {
          lonMin = lonMid;
        } else {
          lonMax = lonMid;
        }
      } else {
        const latMid = (latMin + latMax) / 2;
        if (bitN === 1) {
          latMin = latMid;
        } else {
          latMax = latMid;
        }
      }
      evenBit = !evenBit;
    }
  }

  return {
    sw: { lat: latMin, lng: lonMin },
    ne: { lat: latMax, lng: lonMax },
  };
}

/**
 * Picks optimal geohash prefix length so the 3x3 cell grid covers the search radius.
 * Precision 4 (~39km x 20km), 5 (~4.9km x 4.9km), 6 (~1.2km x 0.6km), 7 (~153m x 153m).
 */
export function selectGeohashPrecision(radiusKm: number): number {
  if (radiusKm <= 0.15) return 7;
  if (radiusKm <= 1.2) return 6;
  if (radiusKm <= 6) return 5;
  if (radiusKm <= 28) return 4;
  return 3;
}

/**
 * Returns the center geohash prefix and its 8 adjacent neighbor prefixes (deduplicated).
 */
export function getGeohashSearchPrefixes(
  lat: number,
  lng: number,
  radiusKm: number
): string[] {
  const precision = selectGeohashPrecision(radiusKm);
  const centerHash = encodeGeohash(lat, lng, precision);
  const bounds = decodeGeohashBounds(centerHash);

  const cellLatHeight = bounds.ne.lat - bounds.sw.lat;
  const cellLngWidth = bounds.ne.lng - bounds.sw.lng;
  const centerLat = (bounds.sw.lat + bounds.ne.lat) / 2;
  const centerLng = (bounds.sw.lng + bounds.ne.lng) / 2;

  const prefixes = new Set<string>();
  for (let dLat = -1; dLat <= 1; dLat += 1) {
    for (let dLng = -1; dLng <= 1; dLng += 1) {
      const sampleLat = Math.max(-89.99, Math.min(89.99, centerLat + dLat * cellLatHeight));
      const sampleLng = centerLng + dLng * cellLngWidth;
      prefixes.add(encodeGeohash(sampleLat, sampleLng, precision));
    }
  }

  return Array.from(prefixes);
}

/**
 * Calculates great-circle distance in kilometers using the Haversine formula.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceFa(distanceKm: number): string {
  const toFa = (v: string) =>
    v.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)] ?? d);

  if (distanceKm < 1) {
    const meters = Math.max(10, Math.round((distanceKm * 1000) / 10) * 10);
    return `${toFa(String(meters))} متر`;
  }
  const rounded = distanceKm < 10 ? distanceKm.toFixed(1) : String(Math.round(distanceKm));
  return `${toFa(rounded.replace('.', '٫'))} کیلومتر`;
}

export function formatRadiusLabelFa(radiusKm: number): string {
  const toFa = (v: string) =>
    v.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)] ?? d);

  if (radiusKm < 1) {
    const meters = Math.round(radiusKm * 1000);
    return `${toFa(String(meters))} متر`;
  }
  const formatted = Number.isInteger(radiusKm)
    ? String(radiusKm)
    : radiusKm.toFixed(1).replace('.', '٫');
  return `${toFa(formatted)} کیلومتر`;
}
