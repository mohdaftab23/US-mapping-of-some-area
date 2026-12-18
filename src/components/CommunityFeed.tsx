import { Star } from 'lucide-react';
import {
  CROWD_LABELS,
  EDITORIAL_PHOTOS,
  NOISE_LABELS,
  SEATING_LABELS,
} from '../constants/assets';
import type { CafeReview, EnrichedCafeSpot, ReviewPhotoCard } from '../types/cafe';
import { formatRelativeTime } from '../utils/cafeLogic';

interface CommunityFeedProps {
  reviews: CafeReview[];
  photoCards: Record<string, ReviewPhotoCard>;
  cafesById: Record<string, EnrichedCafeSpot>;
  onJumpToCafe: (placeId: string) => void;
  onExploreMap: () => void;
}

export function CommunityFeed({
  reviews,
  photoCards,
  cafesById,
  onJumpToCafe,
  onExploreMap,
}: CommunityFeedProps) {
  return (
    <main className="flex-1 overflow-y-auto bg-[#FAF9F6]">
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-8 md:py-10 space-y-8">
        <div className="border-b border-[#E6E2DC] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold text-[#1A1816] tracking-tight">
              Community Reviews & Photo Cards
            </h1>
            <p className="text-sm text-[#5C5750] mt-1.5 max-w-xl">
              Live Wi-Fi readings, acoustic notes, seating updates, and workspace photos shared by
              remote workers.
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs text-[#767068]">
            {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
          </span>
        </div>

        {reviews.length === 0 ? (
          <div className="bg-white border border-[#E6E2DC] rounded-xl p-10 text-center max-w-xl mx-auto">
            <img
              src={EDITORIAL_PHOTOS.sunlit}
              alt="Sunlit coffee shop workspace"
              className="w-full h-48 object-cover rounded-lg mb-5"
            />
            <h2 className="font-display text-xl text-[#1A1816]">Start the field notes</h2>
            <p className="text-sm text-[#5C5750] mt-2 leading-relaxed">
              Select any coffee shop pin on the map to share its current Wi-Fi speed, noise level,
              and a photo card from your desk.
            </p>
            <button
              type="button"
              onClick={onExploreMap}
              className="mt-5 px-5 py-2.5 text-sm font-medium bg-[#1B4332] text-white rounded-lg hover:bg-[#143325] cursor-pointer"
            >
              Explore the map
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {reviews.map((rev) => {
              const cafe = cafesById[rev.placeId];
              const photoCard = rev.photoCardId ? photoCards[rev.photoCardId] : undefined;
              const presetSrc =
                rev.presetPhotoKey && rev.presetPhotoKey in EDITORIAL_PHOTOS
                  ? EDITORIAL_PHOTOS[rev.presetPhotoKey as keyof typeof EDITORIAL_PHOTOS]
                  : null;
              const imageSrc = photoCard?.imageData || presetSrc;

              return (
                <article
                  key={rev.id}
                  className="bg-white border border-[#E6E2DC] rounded-xl overflow-hidden flex flex-col"
                >
                  {imageSrc && (
                    <div className="h-48 bg-[#F2F0EC] overflow-hidden">
                      <img
                        src={imageSrc}
                        alt={photoCard?.caption || rev.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#767068]">
                        <span className="truncate font-medium text-[#5C5750]">
                          {cafe ? cafe.name : 'Neighborhood coffee shop'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#B5651D] font-medium shrink-0">
                          <Star className="w-3.5 h-3.5" fill="currentColor" />
                          {rev.rating.toFixed(1)}
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-[#1A1816] mt-1.5">{rev.title}</h3>
                      <p className="text-sm text-[#5C5750] leading-relaxed mt-1.5">
                        {rev.comment}
                      </p>
                    </div>

                    <div className="space-y-2.5 pt-3 border-t border-[#F2F0EC]">
                      <div className="text-xs font-mono tabular-nums text-[#5C5750]">
                        {rev.wifiMbps} Mbps · {NOISE_LABELS[rev.noiseLevel]} ·{' '}
                        {SEATING_LABELS[rev.seatingLevel]} · {CROWD_LABELS[rev.crowdLevel]}
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#767068]">
                          {rev.authorName} · {formatRelativeTime(rev.createdAtMillis)}
                        </span>
                        {cafe && (
                          <button
                            type="button"
                            onClick={() => onJumpToCafe(cafe.placeId)}
                            className="font-medium text-[#1B4332] hover:underline cursor-pointer"
                          >
                            View on map
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
