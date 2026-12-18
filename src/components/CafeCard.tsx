import { useState } from 'react';
import { Bookmark, Footprints, Star } from 'lucide-react';
import {
  CATEGORY_META,
  CROWD_LABELS,
  NOISE_LABELS,
  SEATING_LABELS,
} from '../constants/assets';
import type { EnrichedCafeSpot } from '../types/cafe';
import { formatDistance } from '../utils/cafeLogic';

interface CafeCardProps {
  cafe: EnrichedCafeSpot;
  selected: boolean;
  saved: boolean;
  onSelect: () => void;
  onPreviewRoute: () => void;
  onToggleSave: () => void;
}

export function CafeCard({
  cafe,
  selected,
  saved,
  onSelect,
  onPreviewRoute,
  onToggleSave,
}: CafeCardProps) {
  const meta = CATEGORY_META[cafe.category];
  const [imgFailed, setImgFailed] = useState(false);

  const imageSrc = !imgFailed && cafe.photoUrl ? cafe.photoUrl : meta.fallbackImage;
  const displayRating = cafe.avgCommunityRating ?? cafe.googleRating;

  return (
    <article
      className={`group rounded-xl border transition-colors duration-150 overflow-hidden bg-white ${
        selected
          ? 'border-[#1B4332] ring-1 ring-[#1B4332]'
          : 'border-[#E6E2DC] hover:border-[#D4CFC6]'
      }`}
    >
      <div className="flex flex-col sm:flex-row">
        {/* Photo slot */}
        <button
          type="button"
          onClick={onSelect}
          className="relative sm:w-32 h-36 sm:h-auto shrink-0 bg-[#F2F0EC] overflow-hidden cursor-pointer text-left"
          aria-label={`View details for ${cafe.name}`}
        >
          <img
            src={imageSrc}
            alt={cafe.name}
            referrerPolicy="no-referrer"
            onError={() => {
              if (!imgFailed) setImgFailed(true);
            }}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          {!cafe.photoUrl && (
            <div className="sr-only">{meta.label} workspace photo</div>
          )}
        </button>

        {/* Body */}
        <div className="flex-1 min-w-0 p-4 flex flex-col justify-between gap-2.5">
          <div>
            {/* Unboxed metadata line */}
            <div className="flex items-center justify-between gap-2 text-xs text-[#767068] mb-1">
              <div className="flex items-center gap-1.5 min-w-0 truncate">
                <span className="font-medium text-[#5C5750]">{meta.label}</span>
                {cafe.isOpenNow !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className={cafe.isOpenNow ? 'text-[#1B4332] font-medium' : 'text-[#8B3A2E]'}>
                      {cafe.isOpenNow ? 'Open' : 'Closed'}
                    </span>
                  </>
                )}
                {cafe.distanceMetersFromOrigin !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatDistance(cafe.distanceMetersFromOrigin)}
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={onToggleSave}
                aria-label={saved ? `Remove ${cafe.name} from saved` : `Save ${cafe.name}`}
                className={`p-1 rounded-md transition-colors cursor-pointer shrink-0 ${
                  saved ? 'text-[#1B4332]' : 'text-[#767068] hover:text-[#1A1816]'
                }`}
              >
                <Bookmark className="w-4 h-4" fill={saved ? 'currentColor' : 'none'} />
              </button>
            </div>

            <button
              type="button"
              onClick={onSelect}
              className="text-left w-full cursor-pointer"
            >
              <h3 className="text-[15px] font-semibold text-[#1A1816] leading-snug truncate">
                {cafe.name}
              </h3>
            </button>
            <p className="text-xs text-[#5C5750] truncate mt-0.5">{cafe.address}</p>
          </div>

          {/* Unboxed workspace metrics */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5C5750]">
            {displayRating !== null && (
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#1A1816] font-medium">
                <Star className="w-3 h-3 text-[#B5651D]" fill="#B5651D" />
                {displayRating.toFixed(1)}
              </span>
            )}
            <span aria-hidden="true" className="text-[#D4CFC6]">
              ·
            </span>
            <span className={cafe.wifiMbps !== null ? 'font-mono tabular-nums' : ''}>
              {cafe.wifiMbps !== null ? `${cafe.wifiMbps} Mbps` : 'Wi-Fi unrated'}
            </span>
            <span aria-hidden="true" className="text-[#D4CFC6]">
              ·
            </span>
            <span>{cafe.noiseLevel ? NOISE_LABELS[cafe.noiseLevel] : 'Noise unrated'}</span>
            {cafe.seatingLevel && (
              <>
                <span aria-hidden="true" className="text-[#D4CFC6]">
                  ·
                </span>
                <span>{SEATING_LABELS[cafe.seatingLevel]}</span>
              </>
            )}
            {cafe.crowdLevel && (
              <>
                <span aria-hidden="true" className="text-[#D4CFC6]">
                  ·
                </span>
                <span>{CROWD_LABELS[cafe.crowdLevel]}</span>
              </>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-3 pt-1 border-t border-[#F2F0EC]">
            <button
              type="button"
              onClick={onSelect}
              className="text-xs font-medium text-[#1A1816] hover:text-[#1B4332] transition-colors cursor-pointer whitespace-nowrap"
            >
              Details & reviews
              {cafe.communityReviewCount > 0 ? ` (${cafe.communityReviewCount})` : ''}
            </button>
            <button
              type="button"
              onClick={onPreviewRoute}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4332] hover:text-[#143325] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Footprints className="w-3.5 h-3.5" />
              Walk route
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
