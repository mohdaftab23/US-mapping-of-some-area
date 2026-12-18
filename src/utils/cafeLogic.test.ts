import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FILTERS,
  classifyCafeCategory,
  computeDistanceMeters,
  computeUpdatedRatingStats,
  countActiveFilters,
  enrichCafeSpot,
  formatDistance,
  formatWalkDuration,
  isValidPhotoCardPayload,
  matchesCafeFilters,
  sortCafes,
  summarizeReviews,
  validateReviewDraft,
} from './cafeLogic';
import type { CafeReview, CafeSpot, SpotCommunityStatus } from '../types/cafe';

const baseSpot: CafeSpot = {
  placeId: 'ChIJ_test_cafe_01',
  name: 'Northlight Coffee House',
  address: '410 Octavia St, San Francisco, CA',
  location: { lat: 37.7765, lng: -122.4242 },
  googleRating: 4.6,
  googleReviewCount: 320,
  isOpenNow: true,
  openingHoursText: ['Mon–Fri: 7:00 AM – 6:00 PM'],
  photoUrl: null,
  websiteURI: null,
  googleMapsURI: null,
  primaryType: 'coffee_shop',
};

const sampleStatus: SpotCommunityStatus = {
  placeId: baseSpot.placeId,
  visibility: 'public',
  wifiMbps: 180,
  noiseLevel: 'quiet',
  seatingLevel: 'plenty',
  crowdLevel: 'calm',
  categoryOverride: 'quiet_study',
  powerOutlets: 'plenty',
  avgCommunityRating: 4.8,
  reviewCount: 4,
  updatedBy: 'user_abc',
  updatedAtMillis: Date.now() - 120000,
};

test('classifyCafeCategory honors community override and falls back sensibly', () => {
  assert.equal(classifyCafeCategory('Random Place', 'cafe', 'patio'), 'patio');
  assert.equal(classifyCafeCategory('Oakwood Roasters', 'coffee_shop', null), 'roastery');
  assert.equal(classifyCafeCategory('Garden Courtyard Cafe', 'cafe', null), 'patio');
  assert.equal(classifyCafeCategory('Civic Study House', 'cafe', null), 'quiet_study');
  assert.equal(classifyCafeCategory('Corner Brew', 'cafe', null), 'fast_wifi');
});

test('matchesCafeFilters evaluates search, category, wifi, noise, seating, and openNow', () => {
  const enriched = enrichCafeSpot(baseSpot, sampleStatus, { lat: 37.7765, lng: -122.4242 });

  assert.equal(matchesCafeFilters(enriched, DEFAULT_FILTERS), true);
  assert.equal(matchesCafeFilters(enriched, { ...DEFAULT_FILTERS, query: 'octavia' }), true);
  assert.equal(matchesCafeFilters(enriched, { ...DEFAULT_FILTERS, query: 'nonexistent' }), false);

  assert.equal(matchesCafeFilters(enriched, { ...DEFAULT_FILTERS, minWifiMbps: 100 }), true);
  assert.equal(matchesCafeFilters(enriched, { ...DEFAULT_FILTERS, minWifiMbps: 250 }), false);

  assert.equal(matchesCafeFilters(enriched, { ...DEFAULT_FILTERS, noiseLevel: 'quiet' }), true);
  assert.equal(matchesCafeFilters(enriched, { ...DEFAULT_FILTERS, noiseLevel: 'lively' }), false);

  assert.equal(matchesCafeFilters(enriched, { ...DEFAULT_FILTERS, seatingLevel: 'available' }), true);
  assert.equal(matchesCafeFilters(enriched, { ...DEFAULT_FILTERS, seatingLevel: 'full' }), false);

  const closedEnriched = enrichCafeSpot({ ...baseSpot, isOpenNow: false }, sampleStatus, null);
  assert.equal(matchesCafeFilters(closedEnriched, { ...DEFAULT_FILTERS, openNowOnly: true }), false);
});

test('countActiveFilters tracks active facets excluding query/sort', () => {
  assert.equal(countActiveFilters(DEFAULT_FILTERS), 0);
  assert.equal(
    countActiveFilters({
      ...DEFAULT_FILTERS,
      query: 'espresso',
      category: 'quiet_study',
      minWifiMbps: 100,
      openNowOnly: true,
    }),
    3
  );
});

test('sortCafes sorts properly by wifi and distance', () => {
  const fast = enrichCafeSpot(
    { ...baseSpot, placeId: 'fast1', location: { lat: 37.785, lng: -122.4242 } },
    { ...sampleStatus, placeId: 'fast1', wifiMbps: 300 },
    baseSpot.location
  );
  const near = enrichCafeSpot(
    { ...baseSpot, placeId: 'near1', location: { lat: 37.7766, lng: -122.4242 } },
    { ...sampleStatus, placeId: 'near1', wifiMbps: 40 },
    baseSpot.location
  );

  assert.equal(sortCafes([near, fast], 'wifi')[0].placeId, 'fast1');
  assert.equal(sortCafes([fast, near], 'distance')[0].placeId, 'near1');
});

test('computeDistanceMeters and formatters produce crisp outputs', () => {
  const dist = computeDistanceMeters(
    { lat: 37.7765, lng: -122.4242 },
    { lat: 37.7795, lng: -122.4242 }
  );
  assert.ok(dist > 300 && dist < 380);
  assert.equal(formatDistance(420), '420 m');
  assert.equal(formatDistance(1450), '1.5 km');
  assert.equal(formatWalkDuration(7 * 60000), '7 min');
  assert.equal(formatWalkDuration(75 * 60000), '1 hr 15 min');
});

test('computeUpdatedRatingStats and summarizeReviews aggregate cleanly', () => {
  const next = computeUpdatedRatingStats({ avgCommunityRating: 4.5, reviewCount: 2 }, 3);
  assert.equal(next.reviewCount, 3);
  assert.equal(next.avgCommunityRating, 4);

  const reviews: CafeReview[] = [
    {
      id: 'r1',
      placeId: 'ChIJ_123',
      visibility: 'public',
      authorId: 'u1',
      authorName: 'Alex',
      rating: 5,
      title: 'Great desks',
      comment: 'Quiet and fast.',
      wifiMbps: 200,
      noiseLevel: 'quiet',
      seatingLevel: 'plenty',
      crowdLevel: 'calm',
      hasPhotoCard: false,
      photoCardId: '',
      presetPhotoKey: '',
      createdAtMillis: 1000,
    },
    {
      id: 'r2',
      placeId: 'ChIJ_123',
      visibility: 'public',
      authorId: 'u2',
      authorName: 'Sam',
      rating: 4,
      title: 'Solid spot',
      comment: 'Busy at noon.',
      wifiMbps: 100,
      noiseLevel: 'moderate',
      seatingLevel: 'limited',
      crowdLevel: 'busy',
      hasPhotoCard: false,
      photoCardId: '',
      presetPhotoKey: '',
      createdAtMillis: 2000,
    },
  ];
  const summary = summarizeReviews(reviews);
  assert.equal(summary.count, 2);
  assert.equal(summary.avgRating, 4.5);
  assert.equal(summary.avgWifiMbps, 150);
});

test('validateReviewDraft and isValidPhotoCardPayload enforce blueprint limits', () => {
  assert.equal(
    validateReviewDraft({
      placeId: 'ChIJ_valid_1',
      rating: 5,
      title: 'Sunlit windows',
      comment: 'Reliable fiber and comfortable chairs.',
      wifiMbps: 150,
      noiseLevel: 'quiet',
      seatingLevel: 'plenty',
      crowdLevel: 'calm',
    }),
    null
  );

  assert.ok(
    validateReviewDraft({
      placeId: 'bad id!',
      rating: 5,
      title: 'Sunlit windows',
      comment: 'Good.',
      wifiMbps: 150,
      noiseLevel: 'quiet',
      seatingLevel: 'plenty',
      crowdLevel: 'calm',
    })
  );

  assert.ok(
    validateReviewDraft({
      placeId: 'ChIJ_valid_1',
      rating: 6,
      title: 'Too high',
      comment: 'Invalid.',
      wifiMbps: 150,
      noiseLevel: 'quiet',
      seatingLevel: 'plenty',
      crowdLevel: 'calm',
    })
  );

  assert.equal(isValidPhotoCardPayload('https://example.com/photo.jpg'), true);
  assert.equal(isValidPhotoCardPayload('javascript:alert(1)'), false);
  assert.equal(isValidPhotoCardPayload('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
});
