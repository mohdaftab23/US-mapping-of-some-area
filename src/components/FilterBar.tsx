import { useRef, useState } from 'react';
import { Crosshair, Search, SlidersHorizontal, X } from 'lucide-react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { CATEGORY_META, NEIGHBORHOOD_PRESETS } from '../constants/assets';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import type { CafeCategory, FilterState, NeighborhoodPreset } from '../types/cafe';
import { countActiveFilters, DEFAULT_FILTERS } from '../utils/cafeLogic';

interface FilterBarProps {
  filters: FilterState;
  onChangeFilters: (next: FilterState) => void;
  activePresetId: string;
  onSelectPreset: (preset: NeighborhoodPreset) => void;
  onSelectLocation: (center: { lat: number; lng: number }, label: string) => void;
  onUseMyLocation: () => void;
  searchCenter: { lat: number; lng: number };
  totalCount: number;
  filteredCount: number;
  isSearchingPlaces: boolean;
}

const CATEGORY_OPTIONS: Array<{ id: 'all' | CafeCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'quiet_study', label: CATEGORY_META.quiet_study.shortLabel },
  { id: 'fast_wifi', label: CATEGORY_META.fast_wifi.shortLabel },
  { id: 'roastery', label: CATEGORY_META.roastery.shortLabel },
  { id: 'patio', label: CATEGORY_META.patio.shortLabel },
];

export function FilterBar({
  filters,
  onChangeFilters,
  activePresetId,
  onSelectPreset,
  onSelectLocation,
  onUseMyLocation,
  searchCenter,
  totalCount,
  filteredCount,
  isSearchingPlaces,
}: FilterBarProps) {
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [searchFocused, setSearchFocused] = useState(false);
  const blurTimeoutRef = useRef<number | null>(null);
  const placesLib = useMapsLibrary('places');

  const { suggestions, error: acError, retry: acRetry, resetSession } =
    useAutocompleteSuggestions(filters.query, searchCenter.lat, searchCenter.lng);

  const activeCount = countActiveFilters(filters);

  const handleSuggestionPick = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    if (!placesLib || !suggestion.placePrediction) return;
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({ fields: ['location', 'displayName'] });
      if (place.location) {
        const label =
          place.displayName || suggestion.placePrediction.mainText?.text || 'Selected area';
        onSelectLocation(
          { lat: place.location.lat(), lng: place.location.lng() },
          label
        );
        onChangeFilters({ ...filters, query: '' });
      }
      resetSession();
      setSearchFocused(false);
    } catch (err) {
      console.error('Failed to fetch autocomplete place details:', err);
    }
  };

  return (
    <div className="bg-white border-b border-[#E6E2DC] px-4 py-3.5 space-y-3 shrink-0">
      {/* Search + Location Row */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <label htmlFor="cafe-search" className="sr-only">
            Search coffee shops or neighborhoods
          </label>
          <Search
            className="w-4 h-4 text-[#767068] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="cafe-search"
            type="text"
            value={filters.query}
            onFocus={() => {
              if (blurTimeoutRef.current) window.clearTimeout(blurTimeoutRef.current);
              setSearchFocused(true);
            }}
            onBlur={() => {
              blurTimeoutRef.current = window.setTimeout(() => setSearchFocused(false), 180);
            }}
            onChange={(e) => onChangeFilters({ ...filters, query: e.target.value })}
            placeholder="Search shops or jump to an area..."
            className="w-full h-10 pl-9 pr-8 text-sm bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg text-[#1A1816] placeholder:text-[#767068] focus:border-[#1B4332] focus:bg-white transition-colors"
          />
          {filters.query && (
            <button
              type="button"
              onClick={() => onChangeFilters({ ...filters, query: '' })}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#767068] hover:text-[#1A1816] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Autocomplete suggestions dropdown */}
          {searchFocused && filters.query.trim().length >= 2 && (suggestions.length > 0 || acError) && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#D4CFC6] rounded-lg shadow-lg z-40 overflow-hidden">
              {acError ? (
                <div className="px-3 py-2.5 text-xs text-[#8B3A2E] flex items-center justify-between">
                  <span>Area suggestions unavailable.</span>
                  <button
                    type="button"
                    onClick={acRetry}
                    className="underline font-medium cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <ul role="listbox" aria-label="Neighborhood suggestions" className="divide-y divide-[#F2F0EC]">
                  <li className="px-3 py-1.5 text-[11px] font-medium text-[#767068] bg-[#FAF9F6]">
                    Jump map to area
                  </li>
                  {suggestions.slice(0, 5).map((suggestion) => {
                    const pred = suggestion.placePrediction;
                    if (!pred) return null;
                    return (
                      <li key={pred.placeId || pred.text.text}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => void handleSuggestionPick(suggestion)}
                          className="w-full text-left px-3 py-2.5 hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                        >
                          <div className="text-sm text-[#1A1816] font-medium truncate">
                            {pred.mainText?.text || pred.text.text}
                          </div>
                          {pred.secondaryText?.text && (
                            <div className="text-xs text-[#767068] truncate">
                              {pred.secondaryText.text}
                            </div>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onUseMyLocation}
          title="Search near my current location"
          aria-label="Use my location"
          className="h-10 w-10 shrink-0 flex items-center justify-center rounded-lg border border-[#E6E2DC] bg-white text-[#5C5750] hover:text-[#1B4332] hover:border-[#D4CFC6] transition-colors cursor-pointer"
        >
          <Crosshair className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
          aria-label="Toggle workspace filters"
          className={`h-10 px-3 shrink-0 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            showAdvanced || activeCount > 0
              ? 'border-[#1B4332] bg-[#1B4332]/5 text-[#1B4332]'
              : 'border-[#E6E2DC] bg-white text-[#5C5750] hover:text-[#1A1816]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{activeCount > 0 ? `Filters (${activeCount})` : 'Filters'}</span>
        </button>
      </div>

      {/* Neighborhood Presets */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scroll-subtle">
        <span className="text-xs text-[#767068] shrink-0 mr-1">Area</span>
        {NEIGHBORHOOD_PRESETS.map((preset) => {
          const active = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#1A1816] text-white font-medium'
                  : 'text-[#5C5750] hover:bg-[#F2F0EC] hover:text-[#1A1816]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Category Segmented Bar */}
      <div
        role="tablist"
        aria-label="Filter by workspace category"
        className="flex items-center gap-1 p-1 bg-[#F2F0EC] rounded-lg overflow-x-auto"
      >
        {CATEGORY_OPTIONS.map((opt) => {
          const isActive = filters.category === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChangeFilters({ ...filters, category: opt.id })}
              className={`flex-1 min-w-fit px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-white text-[#1A1816] shadow-xs'
                  : 'text-[#5C5750] hover:text-[#1A1816]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Advanced Workspace Filters */}
      {showAdvanced && (
        <div className="grid grid-cols-2 gap-2.5 pt-0.5">
          <div>
            <label htmlFor="filter-wifi" className="block text-[11px] font-medium text-[#767068] mb-1">
              Wi-Fi speed
            </label>
            <select
              id="filter-wifi"
              value={filters.minWifiMbps}
              onChange={(e) =>
                onChangeFilters({ ...filters, minWifiMbps: Number(e.target.value) })
              }
              className="w-full h-9 px-2.5 text-xs bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg text-[#1A1816] focus:border-[#1B4332] cursor-pointer"
            >
              <option value={0}>Any speed</option>
              <option value={50}>50+ Mbps</option>
              <option value={100}>100+ Mbps</option>
              <option value={200}>200+ Mbps</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-noise" className="block text-[11px] font-medium text-[#767068] mb-1">
              Noise level
            </label>
            <select
              id="filter-noise"
              value={filters.noiseLevel}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  noiseLevel: e.target.value as FilterState['noiseLevel'],
                })
              }
              className="w-full h-9 px-2.5 text-xs bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg text-[#1A1816] focus:border-[#1B4332] cursor-pointer"
            >
              <option value="all">Any noise</option>
              <option value="quiet">Quiet</option>
              <option value="moderate">Moderate</option>
              <option value="lively">Lively</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-seating" className="block text-[11px] font-medium text-[#767068] mb-1">
              Seating
            </label>
            <select
              id="filter-seating"
              value={filters.seatingLevel}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  seatingLevel: e.target.value as FilterState['seatingLevel'],
                })
              }
              className="w-full h-9 px-2.5 text-xs bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg text-[#1A1816] focus:border-[#1B4332] cursor-pointer"
            >
              <option value="all">Any seating</option>
              <option value="available">Open or limited</option>
              <option value="plenty">Open seats</option>
              <option value="limited">Limited seats</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-sort" className="block text-[11px] font-medium text-[#767068] mb-1">
              Sort by
            </label>
            <select
              id="filter-sort"
              value={filters.sortBy}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  sortBy: e.target.value as FilterState['sortBy'],
                })
              }
              className="w-full h-9 px-2.5 text-xs bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg text-[#1A1816] focus:border-[#1B4332] cursor-pointer"
            >
              <option value="recommended">Recommended</option>
              <option value="rating">Top rated</option>
              <option value="wifi">Fastest Wi-Fi</option>
              <option value="distance">Closest</option>
            </select>
          </div>
        </div>
      )}

      {/* Results & Open Now row */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1A1816] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={filters.openNowOnly}
            onChange={(e) => onChangeFilters({ ...filters, openNowOnly: e.target.checked })}
            className="w-4 h-4 rounded border-[#D4CFC6] text-[#1B4332] accent-[#1B4332] cursor-pointer"
          />
          <span>Open now only</span>
        </label>

        <div className="flex items-center gap-3 text-xs text-[#767068]">
          <span className="font-mono tabular-nums">
            {isSearchingPlaces
              ? 'Finding spots...'
              : `${filteredCount} of ${totalCount} spots`}
          </span>
          {(activeCount > 0 || filters.query.trim().length > 0) && (
            <button
              type="button"
              onClick={() => onChangeFilters(DEFAULT_FILTERS)}
              className="font-medium text-[#1B4332] hover:underline cursor-pointer whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
