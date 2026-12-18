import { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Coffee, List, Map as MapIcon } from 'lucide-react';
import { CafeCard } from './components/CafeCard';
import { CommunityFeed } from './components/CommunityFeed';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { MapExplorer } from './components/MapExplorer';
import { SavedSpotsPanel } from './components/SavedSpotsPanel';
import { SpotDetailDrawer } from './components/SpotDetailDrawer';
import { EDITORIAL_PHOTOS, NEIGHBORHOOD_PRESETS } from './constants/assets';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  subscribeRecentReviews,
  subscribeReviewPhotos,
  subscribeSpotStatuses,
  subscribeUserBookmarks,
  syncUserProfile,
  toggleBookmark,
} from './services/communityService';
import type {
  CafeReview,
  CafeSpot,
  EnrichedCafeSpot,
  FilterState,
  NavView,
  NeighborhoodPreset,
  ReviewPhotoCard,
  SpotCommunityStatus,
  UserBookmark,
} from './types/cafe';
import {
  DEFAULT_FILTERS,
  enrichCafeSpot,
  matchesCafeFilters,
  sortCafes,
} from './utils/cafeLogic';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

export default function App() {
  const defaultPreset = NEIGHBORHOOD_PRESETS[0];

  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [activeView, setActiveView] = useState<NavView>('explore');
  const [mobilePane, setMobilePane] = useState<'list' | 'map'>('list');

  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  // Map & discovery state
  const [activePresetId, setActivePresetId] = useState<string>(defaultPreset.id);
  const [searchCenter, setSearchCenter] = useState<{ lat: number; lng: number }>(
    defaultPreset.center
  );
  const [originLocation, setOriginLocation] = useState<{ lat: number; lng: number }>(
    defaultPreset.center
  );
  const [originLabel, setOriginLabel] = useState<string>(defaultPreset.label);
  const [rawCafes, setRawCafes] = useState<CafeSpot[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);

  // Filter & selection state
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [routeTargetPlaceId, setRouteTargetPlaceId] = useState<string | null>(null);

  // Firestore community state
  const [statuses, setStatuses] = useState<Record<string, SpotCommunityStatus>>({});
  const [reviews, setReviews] = useState<CafeReview[]>([]);
  const [photoCards, setPhotoCards] = useState<Record<string, ReviewPhotoCard>>({});
  const [bookmarksByPlaceId, setBookmarksByPlaceId] = useState<Record<string, UserBookmark>>({});

  // Listen for Google Maps quota errors globally
  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void syncUserProfile().catch((err) => {
          console.error('Profile sync failed:', err);
        });
      } else {
        setBookmarksByPlaceId({});
      }
    });
    return unsubscribe;
  }, []);

  // Subscribe to public community spot statuses, reviews, and photo cards
  useEffect(() => {
    const unsubStatuses = subscribeSpotStatuses(setStatuses);
    const unsubReviews = subscribeRecentReviews(setReviews);
    const unsubPhotos = subscribeReviewPhotos(setPhotoCards);
    return () => {
      unsubStatuses();
      unsubReviews();
      unsubPhotos();
    };
  }, []);

  // Subscribe to private user bookmarks when signed in
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) {
      setBookmarksByPlaceId({});
      return;
    }
    return subscribeUserBookmarks(uid, setBookmarksByPlaceId);
  }, [authReady, uid]);

  // Enrich raw Google Places with community live data
  const enrichedCafes = useMemo<EnrichedCafeSpot[]>(() => {
    return rawCafes.map((spot) =>
      enrichCafeSpot(spot, statuses[spot.placeId], originLocation)
    );
  }, [rawCafes, statuses, originLocation]);

  const cafesById = useMemo<Record<string, EnrichedCafeSpot>>(() => {
    const map: Record<string, EnrichedCafeSpot> = {};
    for (const c of enrichedCafes) {
      map[c.placeId] = c;
    }
    return map;
  }, [enrichedCafes]);

  const filteredCafes = useMemo<EnrichedCafeSpot[]>(() => {
    const matched = enrichedCafes.filter((cafe) => matchesCafeFilters(cafe, filters));
    return sortCafes(matched, filters.sortBy);
  }, [enrichedCafes, filters]);

  const selectedCafe = selectedPlaceId ? cafesById[selectedPlaceId] ?? null : null;
  const routeTargetCafe = routeTargetPlaceId ? cafesById[routeTargetPlaceId] ?? null : null;

  const selectedCafeReviews = useMemo<CafeReview[]>(() => {
    if (!selectedPlaceId) return [];
    return reviews.filter((r) => r.placeId === selectedPlaceId);
  }, [reviews, selectedPlaceId]);

  const bookmarksList = useMemo<UserBookmark[]>(() => {
    return Object.values(bookmarksByPlaceId).sort(
      (a, b) => b.createdAtMillis - a.createdAtMillis
    );
  }, [bookmarksByPlaceId]);

  const handleSignIn = useCallback(async () => {
    setAuthMessage(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthMessage('Could not complete Google sign-in. Please try again.');
      }
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
    } catch (err) {
      console.error('Sign-out failed:', err);
    }
  }, []);

  const handleSelectPreset = useCallback((preset: NeighborhoodPreset) => {
    setActivePresetId(preset.id);
    setSearchCenter(preset.center);
    setOriginLocation(preset.center);
    setOriginLabel(preset.label);
    setSelectedPlaceId(null);
    setRouteTargetPlaceId(null);
  }, []);

  const handleSelectLocation = useCallback(
    (center: { lat: number; lng: number }, label: string) => {
      setActivePresetId('');
      setSearchCenter(center);
      setOriginLocation(center);
      setOriginLabel(label);
      setSelectedPlaceId(null);
      setRouteTargetPlaceId(null);
    },
    []
  );

  const handleUseMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setPlacesError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setActivePresetId('');
        setSearchCenter(coords);
        setOriginLocation(coords);
        setOriginLabel('Your location');
        setSelectedPlaceId(null);
        setRouteTargetPlaceId(null);
      },
      () => {
        setPlacesError('Location access denied. Pick a neighborhood above to explore.');
      },
      { timeout: 8000 }
    );
  }, []);

  const handleToggleSave = useCallback(
    async (cafe: EnrichedCafeSpot) => {
      if (!user) {
        await handleSignIn();
        return;
      }
      const currentlySaved = Boolean(bookmarksByPlaceId[cafe.placeId]);
      try {
        await toggleBookmark({
          placeId: cafe.placeId,
          lat: cafe.location.lat,
          lng: cafe.location.lng,
          currentlySaved,
        });
      } catch (err) {
        console.error('Bookmark toggle failed:', err);
      }
    },
    [user, bookmarksByPlaceId, handleSignIn]
  );

  const handleStartRoute = useCallback((cafe: EnrichedCafeSpot) => {
    setSelectedPlaceId(cafe.placeId);
    setRouteTargetPlaceId(cafe.placeId);
    setActiveView('explore');
    setMobilePane('map');
  }, []);

  const handlePlacesDiscovered = useCallback((places: CafeSpot[]) => {
    setRawCafes(places);
  }, []);

  const content = (
    <div className="h-screen flex flex-col bg-[#FAF9F6] text-[#1A1816] overflow-hidden">
      {/* Required Google Maps Platform quota banner (Demo Key specialization) */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm shrink-0">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {authMessage && (
        <div
          role="alert"
          className="bg-[#FDF3F1] border-b border-[#E8C5BF] text-[#8B3A2E] px-4 py-2 text-xs flex items-center justify-center gap-3 shrink-0"
        >
          <span>{authMessage}</span>
          <button
            type="button"
            onClick={() => setAuthMessage(null)}
            className="underline font-medium cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <Header
        activeView={activeView}
        onSelectView={setActiveView}
        savedCount={bookmarksList.length}
        user={user}
        authReady={authReady}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      {activeView === 'explore' && (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row relative">
          {/* Mobile List / Map switcher */}
          <div className="lg:hidden px-4 py-2 bg-white border-b border-[#E6E2DC] flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobilePane('list')}
              className={`flex-1 h-9 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                mobilePane === 'list'
                  ? 'bg-[#1B4332] text-white'
                  : 'bg-[#F2F0EC] text-[#5C5750]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List ({filteredCafes.length})
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('map')}
              className={`flex-1 h-9 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                mobilePane === 'map'
                  ? 'bg-[#1B4332] text-white'
                  : 'bg-[#F2F0EC] text-[#5C5750]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              Map
            </button>
          </div>

          {/* Left Sidebar: Filter + List OR Selected Spot Drawer */}
          <aside
            className={`w-full lg:w-[440px] xl:w-[460px] shrink-0 bg-[#FAF9F6] border-r border-[#E6E2DC] flex flex-col min-h-0 ${
              mobilePane === 'map' ? 'hidden lg:flex' : 'flex flex-1 lg:flex-none'
            }`}
          >
            {selectedCafe ? (
              <SpotDetailDrawer
                cafe={selectedCafe}
                status={statuses[selectedCafe.placeId]}
                reviews={selectedCafeReviews}
                photoCards={photoCards}
                saved={Boolean(bookmarksByPlaceId[selectedCafe.placeId])}
                user={user}
                onClose={() => setSelectedPlaceId(null)}
                onToggleSave={() => void handleToggleSave(selectedCafe)}
                onPreviewRoute={() => handleStartRoute(selectedCafe)}
                onRequireSignIn={() => void handleSignIn()}
              />
            ) : (
              <>
                <FilterBar
                  filters={filters}
                  onChangeFilters={setFilters}
                  activePresetId={activePresetId}
                  onSelectPreset={handleSelectPreset}
                  onSelectLocation={handleSelectLocation}
                  onUseMyLocation={handleUseMyLocation}
                  searchCenter={searchCenter}
                  totalCount={enrichedCafes.length}
                  filteredCount={filteredCafes.length}
                  isSearchingPlaces={isSearchingPlaces}
                />

                <div className="flex-1 overflow-y-auto scroll-subtle p-4 space-y-3">
                  {placesError && (
                    <div
                      role="alert"
                      className="bg-[#FDF3F1] border border-[#E8C5BF] text-[#8B3A2E] rounded-lg p-3.5 text-xs leading-relaxed"
                    >
                      {placesError}
                    </div>
                  )}

                  {isSearchingPlaces && enrichedCafes.length === 0 ? (
                    <div className="space-y-3" aria-label="Loading nearby coffee shops">
                      {[1, 2, 3, 4].map((n) => (
                        <div
                          key={n}
                          className="flex rounded-xl bg-white border border-[#E6E2DC] overflow-hidden animate-pulse"
                        >
                          <div className="w-32 h-32 shrink-0 bg-[#EAE6DE]" />
                          <div className="flex-1 p-4 space-y-2.5">
                            <div className="h-3 w-24 rounded bg-[#EAE6DE]" />
                            <div className="h-4 w-3/4 rounded bg-[#E2DDD4]" />
                            <div className="h-3 w-1/2 rounded bg-[#F0ECE6]" />
                            <div className="h-3 w-2/3 rounded bg-[#F0ECE6] pt-2" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : filteredCafes.length === 0 ? (
                    <div className="bg-white border border-[#E6E2DC] rounded-xl p-6 text-center space-y-3">
                      {rawCafes.length === 0 ? (
                        <>
                          <img
                            src={EDITORIAL_PHOTOS.roastery}
                            alt="Minimalist specialty coffee roastery bar"
                            className="w-full h-36 object-cover rounded-lg"
                          />
                          <h2 className="font-display text-lg text-[#1A1816]">
                            {MAPS_API_KEY
                              ? 'Exploring this neighborhood'
                              : 'Map key needed to discover spots'}
                          </h2>
                          <p className="text-xs text-[#5C5750] leading-relaxed">
                            {MAPS_API_KEY
                              ? 'No coffee shops loaded for this area yet. Try switching neighborhoods or clearing your search.'
                              : 'Configure your Google Maps API key to load live nearby coffee shops, pins, and walking routes.'}
                          </p>
                        </>
                      ) : (
                        <>
                          <Coffee className="w-7 h-7 text-[#767068] mx-auto" />
                          <h2 className="font-display text-lg text-[#1A1816]">
                            No spots match these filters
                          </h2>
                          <p className="text-xs text-[#5C5750] leading-relaxed">
                            Loosen your Wi-Fi speed, noise, seating, or open-now filters to see more
                            places nearby.
                          </p>
                          <button
                            type="button"
                            onClick={() => setFilters(DEFAULT_FILTERS)}
                            className="px-4 py-2 text-xs font-medium bg-[#1B4332] text-white rounded-lg hover:bg-[#143325] cursor-pointer"
                          >
                            Reset filters
                          </button>
                        </>
                      )}
                    </div>
                  ) : (
                    filteredCafes.map((cafe) => (
                      <CafeCard
                        key={cafe.placeId}
                        cafe={cafe}
                        selected={cafe.placeId === selectedPlaceId}
                        saved={Boolean(bookmarksByPlaceId[cafe.placeId])}
                        onSelect={() => setSelectedPlaceId(cafe.placeId)}
                        onPreviewRoute={() => handleStartRoute(cafe)}
                        onToggleSave={() => void handleToggleSave(cafe)}
                      />
                    ))
                  )}
                </div>
              </>
            )}
          </aside>

          {/* Right Map Viewport */}
          <div
            className={`flex-1 min-h-0 ${
              mobilePane === 'list' ? 'hidden lg:block' : 'block'
            }`}
          >
            {MAPS_API_KEY ? (
              <MapExplorer
                searchCenter={searchCenter}
                originLocation={originLocation}
                originLabel={originLabel}
                cafes={filteredCafes}
                selectedPlaceId={selectedPlaceId}
                routeTargetCafe={routeTargetCafe}
                onSelectCafe={(id) => {
                  setSelectedPlaceId(id);
                }}
                onPlacesDiscovered={handlePlacesDiscovered}
                onPlacesLoading={setIsSearchingPlaces}
                onPlacesError={setPlacesError}
                onStartRoute={handleStartRoute}
                onClearRoute={() => setRouteTargetPlaceId(null)}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-8 bg-[#EAE6DE]">
                <div className="max-w-sm bg-white border border-[#E6E2DC] rounded-xl p-6 text-center">
                  <h2 className="font-display text-xl text-[#1A1816]">Google Maps unavailable</h2>
                  <p className="text-xs text-[#5C5750] mt-2 leading-relaxed">
                    Add your Maps API key to enable live map exploration, category pins, and
                    walking route previews.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeView === 'saved' && (
        <SavedSpotsPanel
          user={user}
          bookmarks={bookmarksList}
          cafesById={cafesById}
          onSignIn={() => void handleSignIn()}
          onExploreMap={() => setActiveView('explore')}
          onViewCafe={(placeId) => {
            setSelectedPlaceId(placeId);
            setActiveView('explore');
            setMobilePane('list');
          }}
          onPreviewRoute={(placeId) => {
            const target = cafesById[placeId];
            if (target) handleStartRoute(target);
          }}
          onRemoveBookmark={(bm) => {
            void toggleBookmark({
              placeId: bm.placeId,
              lat: bm.lat,
              lng: bm.lng,
              currentlySaved: true,
            });
          }}
        />
      )}

      {activeView === 'community' && (
        <CommunityFeed
          reviews={reviews}
          photoCards={photoCards}
          cafesById={cafesById}
          onJumpToCafe={(placeId) => {
            setSelectedPlaceId(placeId);
            setActiveView('explore');
            setMobilePane('list');
          }}
          onExploreMap={() => setActiveView('explore')}
        />
      )}
    </div>
  );

  if (!MAPS_API_KEY) {
    return content;
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['places', 'routes', 'marker']}
      language="en"
      region="US"
    >
      {content}
    </APIProvider>
  );
}
