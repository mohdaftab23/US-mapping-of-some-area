export type CafeCategory = 'quiet_study' | 'fast_wifi' | 'roastery' | 'patio';

export type NoiseLevel = 'quiet' | 'moderate' | 'lively';

export type SeatingLevel = 'plenty' | 'limited' | 'full';

export type CrowdLevel = 'calm' | 'busy' | 'packed';

export type OutletLevel = 'plenty' | 'some' | 'scarce';

export type NavView = 'explore' | 'saved' | 'community';

export interface NeighborhoodPreset {
  id: string;
  label: string;
  city: string;
  center: { lat: number; lng: number };
  zoom: number;
}

export interface CafeSpot {
  placeId: string;
  name: string;
  address: string;
  location: { lat: number; lng: number };
  googleRating: number | null;
  googleReviewCount: number;
  isOpenNow: boolean | null;
  openingHoursText: string[];
  photoUrl: string | null;
  websiteURI: string | null;
  googleMapsURI: string | null;
  primaryType: string | null;
}

export interface SpotCommunityStatus {
  placeId: string;
  visibility: 'public';
  wifiMbps: number;
  noiseLevel: NoiseLevel;
  seatingLevel: SeatingLevel;
  crowdLevel: CrowdLevel;
  categoryOverride: CafeCategory;
  powerOutlets: OutletLevel;
  avgCommunityRating: number;
  reviewCount: number;
  updatedBy: string;
  updatedAtMillis: number;
}

export interface EnrichedCafeSpot extends CafeSpot {
  category: CafeCategory;
  wifiMbps: number | null;
  noiseLevel: NoiseLevel | null;
  seatingLevel: SeatingLevel | null;
  crowdLevel: CrowdLevel | null;
  powerOutlets: OutletLevel | null;
  avgCommunityRating: number | null;
  communityReviewCount: number;
  hasLiveStatus: boolean;
  lastUpdatedMillis: number | null;
  distanceMetersFromOrigin: number | null;
}

export interface CafeReview {
  id: string;
  placeId: string;
  visibility: 'public';
  authorId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  wifiMbps: number;
  noiseLevel: NoiseLevel;
  seatingLevel: SeatingLevel;
  crowdLevel: CrowdLevel;
  hasPhotoCard: boolean;
  photoCardId: string;
  presetPhotoKey: string;
  createdAtMillis: number;
}

export interface ReviewPhotoCard {
  id: string;
  reviewId: string;
  placeId: string;
  visibility: 'public';
  authorId: string;
  caption: string;
  imageData: string;
  createdAtMillis: number;
}

export interface UserBookmark {
  id: string;
  userId: string;
  placeId: string;
  note: string;
  lat: number;
  lng: number;
  createdAtMillis: number;
}

export interface FilterState {
  query: string;
  category: 'all' | CafeCategory;
  minWifiMbps: number;
  noiseLevel: 'all' | NoiseLevel;
  seatingLevel: 'all' | 'available' | SeatingLevel;
  openNowOnly: boolean;
  sortBy: 'recommended' | 'rating' | 'wifi' | 'distance';
}

export interface WalkingRouteSummary {
  placeId: string;
  originLabel: string;
  destinationName: string;
  distanceMeters: number;
  durationMillis: number;
}
