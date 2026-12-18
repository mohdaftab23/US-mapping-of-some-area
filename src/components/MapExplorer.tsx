import { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { BookOpen, Coffee, Footprints, Leaf, Wifi, X } from 'lucide-react';
import { CATEGORY_META, NOISE_LABELS, SEATING_LABELS } from '../constants/assets';
import type { CafeCategory, CafeSpot, EnrichedCafeSpot, WalkingRouteSummary } from '../types/cafe';
import { formatDistance, formatWalkDuration } from '../utils/cafeLogic';

interface MapExplorerProps {
  searchCenter: { lat: number; lng: number };
  originLocation: { lat: number; lng: number };
  originLabel: string;
  cafes: EnrichedCafeSpot[];
  selectedPlaceId: string | null;
  routeTargetCafe: EnrichedCafeSpot | null;
  onSelectCafe: (placeId: string | null) => void;
  onPlacesDiscovered: (places: CafeSpot[], centerKey: string) => void;
  onPlacesLoading: (loading: boolean) => void;
  onPlacesError: (message: string | null) => void;
  onStartRoute: (cafe: EnrichedCafeSpot) => void;
  onClearRoute: () => void;
}

function isQuotaError(err: unknown): boolean {
  const msg = String(err ?? '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('Quota') ||
    msg.includes('429')
  );
}

function CategoryGlyph({ category }: { category: CafeCategory }) {
  if (category === 'quiet_study') return <BookOpen className="w-3.5 h-3.5" />;
  if (category === 'fast_wifi') return <Wifi className="w-3.5 h-3.5" />;
  if (category === 'patio') return <Leaf className="w-3.5 h-3.5" />;
  return <Coffee className="w-3.5 h-3.5" />;
}

/**
 * Queries Places API (New) near the active neighborhood center without using
 * deprecated PlacesService. Deduplicates requests per centerKey.
 */
function PlacesFetcher({
  centerLat,
  centerLng,
  onPlacesDiscovered,
  onPlacesLoading,
  onPlacesError,
}: {
  centerLat: number;
  centerLng: number;
  onPlacesDiscovered: (places: CafeSpot[], centerKey: string) => void;
  onPlacesLoading: (loading: boolean) => void;
  onPlacesError: (message: string | null) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const map = useMap();
  const lastCenterKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ReturnType<typeof google.maps.places.Place.searchNearby>;
  } | null>(null);
  const onDiscoveredRef = useRef(onPlacesDiscovered);
  const onLoadingRef = useRef(onPlacesLoading);
  const onErrorRef = useRef(onPlacesError);

  useEffect(() => {
    onDiscoveredRef.current = onPlacesDiscovered;
    onLoadingRef.current = onPlacesLoading;
    onErrorRef.current = onPlacesError;
  });

  const centerKey = `${centerLat.toFixed(4)},${centerLng.toFixed(4)}`;

  useEffect(() => {
    if (map) {
      map.panTo({ lat: centerLat, lng: centerLng });
    }
  }, [map, centerLat, centerLng]);

  useEffect(() => {
    if (!placesLib) return;
    if (lastCenterKeyRef.current === centerKey) return;

    let cancelled = false;
    let activePromise: ReturnType<typeof google.maps.places.Place.searchNearby>;

    if (inFlightRef.current?.key === centerKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      const request: google.maps.places.SearchNearbyRequest = {
        fields: [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'rating',
          'userRatingCount',
          'regularOpeningHours',
          'photos',
          'primaryType',
          'websiteURI',
          'googleMapsURI',
        ],
        locationRestriction: {
          center: { lat: centerLat, lng: centerLng },
          radius: 1200,
        },
        includedTypes: ['coffee_shop', 'cafe'],
        maxResultCount: 16,
        rankPreference: placesLib.SearchNearbyRankPreference.POPULARITY,
      };
      activePromise = placesLib.Place.searchNearby(request);
      inFlightRef.current = { key: centerKey, promise: activePromise };
    }

    onLoadingRef.current(true);
    onErrorRef.current(null);

    activePromise
      .then(({ places }) => {
        if (cancelled) return;
        lastCenterKeyRef.current = centerKey;
        if (inFlightRef.current?.key === centerKey) {
          inFlightRef.current = null;
        }
        onLoadingRef.current(false);

        const mapped: CafeSpot[] = (places ?? [])
          .filter((p) => p.id && p.location)
          .map((p) => {
            let isOpen: boolean | null = null;
            let photoUrl: string | null = null;
            try {
              const firstPhoto = p.photos?.[0];
              if (firstPhoto) {
                photoUrl = firstPhoto.getURI({ maxWidth: 720, maxHeight: 540 });
              }
            } catch {
              photoUrl = null;
            }

            // Compute open state safely from regularOpeningHours.periods when present
            const hours = p.regularOpeningHours;
            if (hours?.periods && hours.periods.length > 0) {
              const now = new Date();
              const day = now.getDay();
              const mins = now.getHours() * 60 + now.getMinutes();
              const matched = hours.periods.some((period) => {
                if (!period.open) return false;
                if (!period.close) return true; // 24 hours
                const openMin = (period.open.hour ?? 0) * 60 + (period.open.minute ?? 0);
                const closeMin = (period.close.hour ?? 0) * 60 + (period.close.minute ?? 0);
                if (period.open.day === day && period.close.day === day) {
                  return mins >= openMin && mins <= closeMin;
                }
                if (period.open.day === day && period.close.day !== day) {
                  return mins >= openMin;
                }
                if (period.close.day === day && period.open.day !== day) {
                  return mins <= closeMin;
                }
                return false;
              });
              isOpen = matched;
            }

            return {
              placeId: p.id,
              name: p.displayName || 'Coffee Shop',
              address: p.formattedAddress || '',
              location: {
                lat: p.location!.lat(),
                lng: p.location!.lng(),
              },
              googleRating: typeof p.rating === 'number' ? p.rating : null,
              googleReviewCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : 0,
              isOpenNow: isOpen,
              openingHoursText: hours?.weekdayDescriptions ?? [],
              photoUrl,
              websiteURI: p.websiteURI ?? null,
              googleMapsURI: p.googleMapsURI ?? null,
              primaryType: p.primaryType ?? null,
            };
          });

        onDiscoveredRef.current(mapped, centerKey);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        lastCenterKeyRef.current = centerKey;
        if (inFlightRef.current?.key === centerKey) {
          inFlightRef.current = null;
        }
        onLoadingRef.current(false);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Nearby coffee shop search failed:', err);
        onErrorRef.current(
          'Unable to load nearby coffee shops from Google Maps. Check your connection or API quota.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, centerKey, centerLat, centerLng]);

  return null;
}

/**
 * Renders live walking routes using the modern Routes API (`Route.computeRoutes`).
 */
function WalkingRouteOverlay({
  origin,
  originLabel,
  targetCafe,
  onClearRoute,
}: {
  origin: { lat: number; lng: number };
  originLabel: string;
  targetCafe: EnrichedCafeSpot | null;
  onClearRoute: () => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;
  } | null>(null);

  const [summary, setSummary] = useState<WalkingRouteSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const originKey = `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}`;
  const destKey = targetCafe
    ? `${targetCafe.location.lat.toFixed(5)},${targetCafe.location.lng.toFixed(5)}`
    : '';
  const targetPlaceId = targetCafe?.placeId ?? '';
  const targetName = targetCafe?.name ?? '';

  useEffect(() => {
    if (!targetPlaceId || !destKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      setSummary(null);
      setError(null);
      setLoading(false);
      return;
    }

    if (!routesLib || !map) return;

    const requestKey = `${originKey}->${destKey}:WALKING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const req: google.maps.routes.ComputeRoutesRequest = {
        origin,
        destination: {
          lat: Number(destKey.split(',')[0]),
          lng: Number(destKey.split(',')[1]),
        },
        travelMode: 'WALKING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(req);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    setLoading(true);
    setError(null);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        setLoading(false);

        if (!routes || routes.length === 0) {
          setSummary(null);
          setError('No walking route available for this destination.');
          return;
        }

        const primaryRoute = routes[0];
        const created = primaryRoute.createPolylines();
        created.forEach((poly: google.maps.Polyline) => {
          poly.setOptions({
            strokeColor: '#1B4332',
            strokeOpacity: 0.92,
            strokeWeight: 5,
          });
          poly.setMap(map);
        });
        polylinesRef.current = created;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, { top: 72, right: 64, bottom: 130, left: 64 });
        }

        setSummary({
          placeId: targetPlaceId,
          originLabel,
          destinationName: targetName,
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        setLoading(false);
        setSummary(null);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Walking route calculation failed:', err);
        setError('Unable to load walking directions right now.');
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey, targetPlaceId, targetName, originLabel, origin]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  if (!targetCafe) return null;

  return (
    <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-80 bg-white border border-[#D4CFC6] rounded-xl shadow-lg p-4 z-20">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#1B4332]">
            <Footprints className="w-3.5 h-3.5" />
            <span>Walking preview</span>
          </div>
          <h4 className="text-sm font-semibold text-[#1A1816] truncate mt-0.5">
            {targetCafe.name}
          </h4>
          <p className="text-xs text-[#767068] truncate">From {originLabel}</p>
        </div>
        <button
          type="button"
          onClick={onClearRoute}
          aria-label="Clear walking route"
          className="p-1 text-[#767068] hover:text-[#1A1816] rounded-md cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 pt-3 border-t border-[#F2F0EC]">
        {loading && <p className="text-xs text-[#5C5750]">Calculating walking route...</p>}
        {error && <p className="text-xs text-[#8B3A2E]">{error}</p>}
        {summary && !loading && !error && (
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <span className="font-mono tabular-nums text-xl font-semibold text-[#1A1816]">
                {formatWalkDuration(summary.durationMillis)}
              </span>
              <span className="text-xs text-[#767068] ml-1.5">walk</span>
            </div>
            <div className="font-mono tabular-nums text-sm text-[#5C5750]">
              {formatDistance(summary.distanceMeters)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CafeMarkerItem({
  cafe,
  selected,
  onSelect,
  onStartRoute,
}: {
  cafe: EnrichedCafeSpot;
  selected: boolean;
  onSelect: (placeId: string | null) => void;
  onStartRoute: (cafe: EnrichedCafeSpot) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const meta = CATEGORY_META[cafe.category];

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={cafe.location}
        title={cafe.name}
        zIndex={selected ? 50 : 10}
        onClick={() => onSelect(cafe.placeId)}
      >
        <div
          className={`flex items-center gap-1 px-2 py-1.5 rounded-full border-2 shadow-md transition-transform duration-150 cursor-pointer ${
            selected ? 'scale-110 ring-4 ring-[#1B4332]/20' : 'hover:scale-105'
          }`}
          style={{
            backgroundColor: meta.color,
            borderColor: '#FFFFFF',
            color: '#FFFFFF',
          }}
        >
          <CategoryGlyph category={cafe.category} />
          {cafe.wifiMbps !== null && (
            <span className="font-mono tabular-nums text-[10px] font-semibold leading-none pr-0.5">
              {cafe.wifiMbps}
            </span>
          )}
        </div>
      </AdvancedMarker>

      {selected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={250}
          onCloseClick={() => onSelect(null)}
        >
          <div className="p-0.5 text-[#1A1816] font-sans">
            <div className="text-[11px] font-medium text-[#5C5750]">
              {meta.label}
              {cafe.isOpenNow !== null && (
                <span> · {cafe.isOpenNow ? 'Open' : 'Closed'}</span>
              )}
            </div>
            <div className="text-sm font-semibold mt-0.5 leading-snug">{cafe.name}</div>
            <div className="text-xs text-[#5C5750] mt-1">
              {cafe.wifiMbps !== null ? `${cafe.wifiMbps} Mbps` : 'Wi-Fi unrated'}
              {' · '}
              {cafe.noiseLevel ? NOISE_LABELS[cafe.noiseLevel] : 'Noise unrated'}
              {cafe.seatingLevel ? ` · ${SEATING_LABELS[cafe.seatingLevel]}` : ''}
            </div>
            <button
              type="button"
              onClick={() => onStartRoute(cafe)}
              className="mt-2.5 w-full py-1.5 px-3 text-xs font-medium bg-[#1B4332] text-white rounded-md hover:bg-[#143325] transition-colors cursor-pointer"
            >
              Preview walk route
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function MapExplorer({
  searchCenter,
  originLocation,
  originLabel,
  cafes,
  selectedPlaceId,
  routeTargetCafe,
  onSelectCafe,
  onPlacesDiscovered,
  onPlacesLoading,
  onPlacesError,
  onStartRoute,
  onClearRoute,
}: MapExplorerProps) {
  return (
    <div className="relative w-full h-full bg-[#EAE6DE]" data-testid="map-container">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={searchCenter}
        defaultZoom={15}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={false}
        className="w-full h-full"
      >
        <PlacesFetcher
          centerLat={searchCenter.lat}
          centerLng={searchCenter.lng}
          onPlacesDiscovered={onPlacesDiscovered}
          onPlacesLoading={onPlacesLoading}
          onPlacesError={onPlacesError}
        />

        {/* Origin anchor pin */}
        <AdvancedMarker position={originLocation} title={originLabel} zIndex={5}>
          <div className="w-4 h-4 rounded-full bg-[#1A1816] border-[3px] border-white shadow-md" />
        </AdvancedMarker>

        {/* Filtered coffee shop pins */}
        {cafes.map((cafe) => (
          <CafeMarkerItem
            key={cafe.placeId}
            cafe={cafe}
            selected={cafe.placeId === selectedPlaceId}
            onSelect={onSelectCafe}
            onStartRoute={onStartRoute}
          />
        ))}

        <WalkingRouteOverlay
          origin={originLocation}
          originLabel={originLabel}
          targetCafe={routeTargetCafe}
          onClearRoute={onClearRoute}
        />
      </GoogleMap>

      {/* Subtle category legend overlay */}
      <div className="hidden sm:flex items-center gap-4 px-3.5 py-2 bg-white/95 backdrop-blur-xs border border-[#E6E2DC] rounded-lg shadow-sm absolute top-3 left-3 z-10 text-xs text-[#5C5750]">
        {(['quiet_study', 'fast_wifi', 'roastery', 'patio'] as CafeCategory[]).map((cat) => (
          <div key={cat} className="flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: CATEGORY_META[cat].color }}
              aria-hidden="true"
            />
            <span>{CATEGORY_META[cat].label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
