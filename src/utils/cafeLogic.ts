import type {
  CafeCategory,
  CafeReview,
  CafeSpot,
  CrowdLevel,
  EnrichedCafeSpot,
  FilterState,
  NoiseLevel,
  OutletLevel,
  SeatingLevel,
  SpotCommunityStatus,
} from '../types/cafe';

export const DEFAULT_FILTERS: FilterState = {
  query: '',
  category: 'all',
  minWifiMbps: 0,
  noiseLevel: 'all',
  seatingLevel: 'all',
  openNowOnly: false,
  sortBy: 'recommended',
};

export const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export function isValidFirestoreId(id: string): boolean {
  return id.length >= 1 && id.length <= 128 && VALID_ID_REGEX.test(id);
}

/**
 * Classifies a coffee shop into one of four custom pin categories
 * using community override first, then lightweight keyword inference
 * from its live Google Places display name and type.
 */
export function classifyCafeCategory(
  name: string,
  primaryType?: string | null,
  communityOverride?: CafeCategory | null
): CafeCategory {
  if (communityOverride) return communityOverride;
  const lower = `${name} ${primaryType ?? ''}`.toLowerCase();
  if (/roast|espresso|coffee lab|beans|bar\b/.test(lower)) return 'roastery';
  if (/garden|patio|courtyard|terrace|park|plaza/.test(lower)) return 'patio';
  if (/book|library|study|tea|quiet|atelier|house/.test(lower)) return 'quiet_study';
  return 'fast_wifi';
}

/**
 * Haversine distance between two lat/lng coordinates in meters.
 */
export function computeDistanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return Math.round(2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

export function enrichCafeSpot(
  spot: CafeSpot,
  status: SpotCommunityStatus | undefined,
  origin: { lat: number; lng: number } | null
): EnrichedCafeSpot {
  const category = classifyCafeCategory(
    spot.name,
    spot.primaryType,
    status?.categoryOverride ?? null
  );
  return {
    ...spot,
    category,
    wifiMbps: status ? status.wifiMbps : null,
    noiseLevel: status ? status.noiseLevel : null,
    seatingLevel: status ? status.seatingLevel : null,
    crowdLevel: status ? status.crowdLevel : null,
    powerOutlets: status ? status.powerOutlets : null,
    avgCommunityRating: status && status.reviewCount > 0 ? status.avgCommunityRating : null,
    communityReviewCount: status ? status.reviewCount : 0,
    hasLiveStatus: Boolean(status),
    lastUpdatedMillis: status ? status.updatedAtMillis : null,
    distanceMetersFromOrigin: origin ? computeDistanceMeters(origin, spot.location) : null,
  };
}

/**
 * Pure filter function applied identically to map pins and sidebar cards.
 */
export function matchesCafeFilters(cafe: EnrichedCafeSpot, filters: FilterState): boolean {
  const q = filters.query.trim().toLowerCase();
  if (q) {
    const haystack = `${cafe.name} ${cafe.address} ${cafe.category}`.toLowerCase();
    if (!haystack.includes(q)) return false;
  }

  if (filters.category !== 'all' && cafe.category !== filters.category) {
    return false;
  }

  if (filters.minWifiMbps > 0) {
    if (cafe.wifiMbps === null || cafe.wifiMbps < filters.minWifiMbps) {
      return false;
    }
  }

  if (filters.noiseLevel !== 'all') {
    if (cafe.noiseLevel !== filters.noiseLevel) {
      return false;
    }
  }

  if (filters.seatingLevel !== 'all') {
    if (filters.seatingLevel === 'available') {
      if (cafe.seatingLevel !== 'plenty' && cafe.seatingLevel !== 'limited') {
        return false;
      }
    } else if (cafe.seatingLevel !== filters.seatingLevel) {
      return false;
    }
  }

  if (filters.openNowOnly && cafe.isOpenNow !== true) {
    return false;
  }

  return true;
}

export function sortCafes(cafes: EnrichedCafeSpot[], sortBy: FilterState['sortBy']): EnrichedCafeSpot[] {
  const copy = [...cafes];
  copy.sort((a, b) => {
    if (sortBy === 'wifi') {
      return (b.wifiMbps ?? -1) - (a.wifiMbps ?? -1);
    }
    if (sortBy === 'rating') {
      const ra = a.avgCommunityRating ?? a.googleRating ?? 0;
      const rb = b.avgCommunityRating ?? b.googleRating ?? 0;
      return rb - ra;
    }
    if (sortBy === 'distance') {
      return (a.distanceMetersFromOrigin ?? Infinity) - (b.distanceMetersFromOrigin ?? Infinity);
    }
    // recommended: prioritize spots with live community data, then rating, then distance
    const scoreA =
      (a.hasLiveStatus ? 2 : 0) +
      (a.isOpenNow === true ? 1 : 0) +
      ((a.avgCommunityRating ?? a.googleRating ?? 3.5) / 5) * 2 -
      ((a.distanceMetersFromOrigin ?? 500) / 5000);
    const scoreB =
      (b.hasLiveStatus ? 2 : 0) +
      (b.isOpenNow === true ? 1 : 0) +
      ((b.avgCommunityRating ?? b.googleRating ?? 3.5) / 5) * 2 -
      ((b.distanceMetersFromOrigin ?? 500) / 5000);
    return scoreB - scoreA;
  });
  return copy;
}

export function countActiveFilters(filters: FilterState): number {
  let count = 0;
  if (filters.category !== 'all') count += 1;
  if (filters.minWifiMbps > 0) count += 1;
  if (filters.noiseLevel !== 'all') count += 1;
  if (filters.seatingLevel !== 'all') count += 1;
  if (filters.openNowOnly) count += 1;
  return count;
}

/**
 * Computes updated average rating & count after adding a new review.
 */
export function computeUpdatedRatingStats(
  existingStatus: Pick<SpotCommunityStatus, 'avgCommunityRating' | 'reviewCount'> | undefined,
  newRating: number
): { avgCommunityRating: number; reviewCount: number } {
  const safeRating = Math.min(5, Math.max(1, newRating));
  const prevCount = existingStatus?.reviewCount ?? 0;
  const prevAvg = existingStatus?.avgCommunityRating ?? 0;
  const nextCount = prevCount + 1;
  const nextAvg = Number((((prevAvg * prevCount) + safeRating) / nextCount).toFixed(2));
  return { avgCommunityRating: nextAvg, reviewCount: nextCount };
}

/**
 * Computes community summary directly from a list of reviews.
 */
export function summarizeReviews(reviews: CafeReview[]): {
  avgRating: number;
  count: number;
  avgWifiMbps: number | null;
} {
  if (reviews.length === 0) {
    return { avgRating: 0, count: 0, avgWifiMbps: null };
  }
  const totalRating = reviews.reduce((sum, r) => sum + r.rating, 0);
  const totalWifi = reviews.reduce((sum, r) => sum + r.wifiMbps, 0);
  return {
    avgRating: Number((totalRating / reviews.length).toFixed(1)),
    count: reviews.length,
    avgWifiMbps: Math.round(totalWifi / reviews.length),
  };
}

export function formatDistance(meters: number | null): string {
  if (meters === null || !Number.isFinite(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(Math.round(meters / 100) / 10).toFixed(1)} km`;
}

export function formatWalkDuration(millis: number): string {
  const minutes = Math.max(1, Math.round(millis / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs} hr` : `${hrs} hr ${mins} min`;
}

export function formatRelativeTime(millis: number | null, nowMillis: number = Date.now()): string {
  if (!millis) return 'No reports yet';
  const diffSec = Math.max(0, Math.floor((nowMillis - millis) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export interface ReviewDraftInput {
  placeId: string;
  rating: number;
  title: string;
  comment: string;
  wifiMbps: number;
  noiseLevel: NoiseLevel;
  seatingLevel: SeatingLevel;
  crowdLevel: CrowdLevel;
}

export function validateReviewDraft(input: ReviewDraftInput): string | null {
  if (!isValidFirestoreId(input.placeId) || input.placeId.length < 3) {
    return 'Select a valid coffee shop before submitting a review.';
  }
  if (!Number.isFinite(input.rating) || input.rating < 1 || input.rating > 5) {
    return 'Choose a star rating between 1 and 5.';
  }
  const title = input.title.trim();
  if (title.length < 1 || title.length > 120) {
    return 'Review headline must be between 1 and 120 characters.';
  }
  const comment = input.comment.trim();
  if (comment.length < 1 || comment.length > 1000) {
    return 'Review notes must be between 1 and 1,000 characters.';
  }
  if (!Number.isFinite(input.wifiMbps) || input.wifiMbps < 1 || input.wifiMbps > 2000) {
    return 'Enter a Wi-Fi speed between 1 and 2,000 Mbps.';
  }
  return null;
}

export interface StatusPulseInput {
  placeId: string;
  wifiMbps: number;
  noiseLevel: NoiseLevel;
  seatingLevel: SeatingLevel;
  crowdLevel: CrowdLevel;
  categoryOverride: CafeCategory;
  powerOutlets: OutletLevel;
}

export function validateStatusPulse(input: StatusPulseInput): string | null {
  if (!isValidFirestoreId(input.placeId) || input.placeId.length < 3) {
    return 'Select a valid coffee shop first.';
  }
  if (!Number.isFinite(input.wifiMbps) || input.wifiMbps < 1 || input.wifiMbps > 2000) {
    return 'Wi-Fi speed must be between 1 and 2,000 Mbps.';
  }
  return null;
}

/**
 * Checks whether an image payload string passes Firestore rules bounds (<= 85KB).
 */
export function isValidPhotoCardPayload(imageData: string): boolean {
  if (!imageData || imageData.length < 10 || imageData.length > 85000) return false;
  return (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageData) ||
    /^https:\/\/.+/.test(imageData)
  );
}
