import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bookmark,
  Camera,
  ExternalLink,
  Footprints,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  CROWD_LABELS,
  EDITORIAL_PHOTO_OPTIONS,
  EDITORIAL_PHOTOS,
  NOISE_LABELS,
  OUTLET_LABELS,
  SEATING_LABELS,
} from '../constants/assets';
import {
  deleteCommunityReview,
  submitCommunityReview,
  updateLiveSpotStatus,
} from '../services/communityService';
import type {
  CafeCategory,
  CafeReview,
  CrowdLevel,
  EnrichedCafeSpot,
  NoiseLevel,
  OutletLevel,
  ReviewPhotoCard,
  SeatingLevel,
  SpotCommunityStatus,
} from '../types/cafe';
import { formatDistance, formatRelativeTime } from '../utils/cafeLogic';
import { compressImageFile } from '../utils/imageCompress';

interface SpotDetailDrawerProps {
  cafe: EnrichedCafeSpot;
  status: SpotCommunityStatus | undefined;
  reviews: CafeReview[];
  photoCards: Record<string, ReviewPhotoCard>;
  saved: boolean;
  user: User | null;
  onClose: () => void;
  onToggleSave: () => void;
  onPreviewRoute: () => void;
  onRequireSignIn: () => void;
}

export function SpotDetailDrawer({
  cafe,
  status,
  reviews,
  photoCards,
  saved,
  user,
  onClose,
  onToggleSave,
  onPreviewRoute,
  onRequireSignIn,
}: SpotDetailDrawerProps) {
  const meta = CATEGORY_META[cafe.category];
  const [heroFailed, setHeroFailed] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'pulse' | 'review'>('overview');

  // Live pulse form state
  const [pulseWifi, setPulseWifi] = useState<string>(String(status?.wifiMbps ?? 100));
  const [pulseNoise, setPulseNoise] = useState<NoiseLevel>(status?.noiseLevel ?? 'quiet');
  const [pulseSeating, setPulseSeating] = useState<SeatingLevel>(status?.seatingLevel ?? 'plenty');
  const [pulseCrowd, setPulseCrowd] = useState<CrowdLevel>(status?.crowdLevel ?? 'calm');
  const [pulseOutlets, setPulseOutlets] = useState<OutletLevel>(status?.powerOutlets ?? 'some');
  const [pulseCategory, setPulseCategory] = useState<CafeCategory>(
    status?.categoryOverride ?? cafe.category
  );
  const [pulseSaving, setPulseSaving] = useState(false);
  const [pulseFeedback, setPulseFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Review form state
  const [rating, setRating] = useState<number>(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [wifiInput, setWifiInput] = useState<string>(String(status?.wifiMbps ?? 120));
  const [noiseInput, setNoiseInput] = useState<NoiseLevel>(status?.noiseLevel ?? 'quiet');
  const [seatingInput, setSeatingInput] = useState<SeatingLevel>(status?.seatingLevel ?? 'plenty');
  const [crowdInput, setCrowdInput] = useState<CrowdLevel>(status?.crowdLevel ?? 'calm');
  const [presetPhotoKey, setPresetPhotoKey] = useState<string>('');
  const [uploadedPhoto, setUploadedPhoto] = useState<string | null>(null);
  const [photoCaption, setPhotoCaption] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setHeroFailed(false);
    setPulseWifi(String(status?.wifiMbps ?? 100));
    setPulseNoise(status?.noiseLevel ?? 'quiet');
    setPulseSeating(status?.seatingLevel ?? 'plenty');
    setPulseCrowd(status?.crowdLevel ?? 'calm');
    setPulseOutlets(status?.powerOutlets ?? 'some');
    setPulseCategory(status?.categoryOverride ?? cafe.category);
    setWifiInput(String(status?.wifiMbps ?? 120));
    setPulseFeedback(null);
    setReviewFeedback(null);
  }, [cafe.placeId, cafe.category, status]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReviewFeedback(null);
    try {
      const compressed = await compressImageFile(file);
      setUploadedPhoto(compressed);
      setPresetPhotoKey('');
    } catch (err) {
      setReviewFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to process image.',
      });
    }
  };

  const handlePulseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    setPulseSaving(true);
    setPulseFeedback(null);
    try {
      await updateLiveSpotStatus({
        placeId: cafe.placeId,
        wifiMbps: Number(pulseWifi),
        noiseLevel: pulseNoise,
        seatingLevel: pulseSeating,
        crowdLevel: pulseCrowd,
        categoryOverride: pulseCategory,
        powerOutlets: pulseOutlets,
        existingStatus: status,
      });
      setPulseFeedback({ type: 'ok', text: 'Live conditions updated for everyone.' });
    } catch (err) {
      setPulseFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not update conditions.',
      });
    } finally {
      setPulseSaving(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    setReviewSaving(true);
    setReviewFeedback(null);
    try {
      await submitCommunityReview({
        placeId: cafe.placeId,
        rating,
        title,
        comment,
        wifiMbps: Number(wifiInput),
        noiseLevel: noiseInput,
        seatingLevel: seatingInput,
        crowdLevel: crowdInput,
        categoryOverride: pulseCategory,
        powerOutlets: pulseOutlets,
        uploadedImageData: uploadedPhoto,
        photoCaption: photoCaption || title,
        presetPhotoKey,
        existingStatus: status,
      });
      setTitle('');
      setComment('');
      setUploadedPhoto(null);
      setPresetPhotoKey('');
      setPhotoCaption('');
      setReviewFeedback({ type: 'ok', text: 'Review published with updated spot conditions.' });
      setActiveTab('overview');
    } catch (err) {
      setReviewFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not publish review.',
      });
    } finally {
      setReviewSaving(false);
    }
  };

  const heroImage = !heroFailed && cafe.photoUrl ? cafe.photoUrl : meta.fallbackImage;

  return (
    <section
      aria-label={`Details for ${cafe.name}`}
      className="flex flex-col h-full bg-white overflow-hidden"
    >
      {/* Hero image */}
      <div className="relative h-48 shrink-0 bg-[#F2F0EC] overflow-hidden">
        <img
          src={heroImage}
          alt={cafe.name}
          referrerPolicy="no-referrer"
          onError={() => setHeroFailed(true)}
          className="w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent"
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close spot details"
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 text-[#1A1816] flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="absolute bottom-3 left-4 right-4 text-white">
          <div className="text-xs text-white/85 flex items-center gap-1.5">
            <span>{meta.label}</span>
            {cafe.isOpenNow !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span>{cafe.isOpenNow ? 'Open now' : 'Closed'}</span>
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
          <h2 className="font-display text-2xl font-semibold leading-tight mt-0.5 truncate">
            {cafe.name}
          </h2>
        </div>
      </div>

      {/* Primary actions */}
      <div className="px-4 py-3 border-b border-[#E6E2DC] flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onPreviewRoute}
          className="flex-1 h-10 inline-flex items-center justify-center gap-2 bg-[#1B4332] text-white text-xs font-medium rounded-lg hover:bg-[#143325] transition-colors cursor-pointer"
        >
          <Footprints className="w-4 h-4" />
          Walk route preview
        </button>
        <button
          type="button"
          onClick={onToggleSave}
          aria-label={saved ? 'Remove bookmark' : 'Save spot'}
          className={`h-10 px-3.5 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
            saved
              ? 'border-[#1B4332] text-[#1B4332] bg-[#1B4332]/5'
              : 'border-[#E6E2DC] text-[#1A1816] hover:bg-[#FAF9F6]'
          }`}
        >
          <Bookmark className="w-4 h-4" fill={saved ? 'currentColor' : 'none'} />
          <span>{saved ? 'Saved' : 'Save'}</span>
        </button>
        {cafe.googleMapsURI && (
          <a
            href={cafe.googleMapsURI}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open in Google Maps"
            className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-[#E6E2DC] text-[#5C5750] hover:text-[#1A1816] hover:bg-[#FAF9F6]"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        )}
      </div>

      {/* Sub-tabs */}
      <div role="tablist" className="px-4 pt-3 flex items-center gap-5 border-b border-[#E6E2DC] shrink-0">
        {[
          { id: 'overview', label: `Overview & Reviews (${reviews.length})` },
          { id: 'pulse', label: 'Update Live Status' },
          { id: 'review', label: 'Write Review' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id as 'overview' | 'pulse' | 'review')}
              className={`pb-2.5 text-xs font-medium whitespace-nowrap transition-colors border-b-2 cursor-pointer ${
                active
                  ? 'border-[#1B4332] text-[#1A1816]'
                  : 'border-transparent text-[#767068] hover:text-[#1A1816]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto scroll-subtle p-4 space-y-5">
        {activeTab === 'overview' && (
          <>
            {/* Live conditions grid */}
            <div>
              <div className="flex items-baseline justify-between mb-2">
                <h3 className="text-xs font-semibold text-[#1A1816]">Workspace snapshot</h3>
                <span className="text-[11px] text-[#767068]">
                  {formatRelativeTime(cafe.lastUpdatedMillis)}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-px bg-[#E6E2DC] border border-[#E6E2DC] rounded-lg overflow-hidden">
                <div className="bg-[#FAF9F6] p-3">
                  <dt className="text-[11px] text-[#767068]">Wi-Fi speed</dt>
                  <dd className="font-mono tabular-nums text-sm font-semibold text-[#1A1816] mt-0.5">
                    {cafe.wifiMbps !== null ? `${cafe.wifiMbps} Mbps` : 'Not yet reported'}
                  </dd>
                </div>
                <div className="bg-[#FAF9F6] p-3">
                  <dt className="text-[11px] text-[#767068]">Noise level</dt>
                  <dd className="text-sm font-semibold text-[#1A1816] mt-0.5">
                    {cafe.noiseLevel ? NOISE_LABELS[cafe.noiseLevel] : 'Not yet reported'}
                  </dd>
                </div>
                <div className="bg-[#FAF9F6] p-3">
                  <dt className="text-[11px] text-[#767068]">Seating</dt>
                  <dd className="text-sm font-semibold text-[#1A1816] mt-0.5">
                    {cafe.seatingLevel ? SEATING_LABELS[cafe.seatingLevel] : 'Not yet reported'}
                  </dd>
                </div>
                <div className="bg-[#FAF9F6] p-3">
                  <dt className="text-[11px] text-[#767068]">Crowd & outlets</dt>
                  <dd className="text-sm font-semibold text-[#1A1816] mt-0.5">
                    {cafe.crowdLevel ? CROWD_LABELS[cafe.crowdLevel] : 'Unrated'}
                    {cafe.powerOutlets ? ` · ${OUTLET_LABELS[cafe.powerOutlets]}` : ''}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Location & hours */}
            <div className="space-y-1.5 text-xs text-[#5C5750] pb-4 border-b border-[#E6E2DC]">
              <p className="text-[#1A1816] font-medium">{cafe.address}</p>
              <div className="flex items-center gap-2">
                {cafe.googleRating !== null && (
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#1A1816]">
                    <Star className="w-3.5 h-3.5 text-[#B5651D]" fill="#B5651D" />
                    {cafe.googleRating.toFixed(1)} Google ({cafe.googleReviewCount})
                  </span>
                )}
                {cafe.avgCommunityRating !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[#1B4332] font-medium">
                      {cafe.avgCommunityRating.toFixed(1)} Community ({cafe.communityReviewCount})
                    </span>
                  </>
                )}
              </div>
              {cafe.openingHoursText.length > 0 && (
                <details className="pt-1">
                  <summary className="text-xs font-medium text-[#1B4332] cursor-pointer">
                    Opening hours
                  </summary>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#5C5750]">
                    {cafe.openingHoursText.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>

            {/* Community reviews list */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#1A1816]">Community reviews</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('review')}
                  className="text-xs font-medium text-[#1B4332] hover:underline cursor-pointer"
                >
                  Add review
                </button>
              </div>

              {reviews.length === 0 ? (
                <div className="bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg p-5 text-center">
                  <p className="text-xs text-[#5C5750]">
                    No community reviews for this spot yet. Share Wi-Fi speed, seating, and photo
                    notes from your visit.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('review')}
                    className="mt-3 px-4 py-2 text-xs font-medium bg-[#1B4332] text-white rounded-lg hover:bg-[#143325] cursor-pointer"
                  >
                    Write the first review
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {reviews.map((rev) => {
                    const photoCard = rev.photoCardId ? photoCards[rev.photoCardId] : undefined;
                    const presetSrc =
                      rev.presetPhotoKey &&
                      rev.presetPhotoKey in EDITORIAL_PHOTOS
                        ? EDITORIAL_PHOTOS[rev.presetPhotoKey as keyof typeof EDITORIAL_PHOTOS]
                        : null;
                    const displayPhoto = photoCard?.imageData || presetSrc;
                    const isAuthor = user?.uid === rev.authorId;

                    return (
                      <article
                        key={rev.id}
                        className="border-b border-[#F2F0EC] pb-4 last:border-b-0 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="font-semibold text-[#1A1816]">{rev.authorName}</span>
                              <span aria-hidden="true" className="text-[#D4CFC6]">·</span>
                              <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-[#B5651D] font-medium">
                                <Star className="w-3 h-3" fill="currentColor" />
                                {rev.rating.toFixed(1)}
                              </span>
                              <span aria-hidden="true" className="text-[#D4CFC6]">·</span>
                              <span className="text-[#767068]">
                                {formatRelativeTime(rev.createdAtMillis)}
                              </span>
                            </div>
                            <h4 className="text-sm font-medium text-[#1A1816] mt-1">{rev.title}</h4>
                          </div>
                          {isAuthor && (
                            <button
                              type="button"
                              onClick={() => void deleteCommunityReview(rev)}
                              aria-label="Delete your review"
                              className="p-1 text-[#767068] hover:text-[#8B3A2E] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <p className="text-xs text-[#5C5750] leading-relaxed">{rev.comment}</p>

                        <div className="text-[11px] text-[#767068] font-mono tabular-nums">
                          {rev.wifiMbps} Mbps · {NOISE_LABELS[rev.noiseLevel]} ·{' '}
                          {SEATING_LABELS[rev.seatingLevel]} · {CROWD_LABELS[rev.crowdLevel]}
                        </div>

                        {displayPhoto && (
                          <figure className="pt-1">
                            <img
                              src={displayPhoto}
                              alt={photoCard?.caption || rev.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-44 object-cover rounded-lg border border-[#E6E2DC]"
                            />
                          </figure>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'pulse' && (
          <form onSubmit={handlePulseSubmit} className="space-y-4">
            <p className="text-xs text-[#5C5750] leading-relaxed">
              Share what this coffee shop feels like right now so nearby remote workers can filter
              pins accurately.
            </p>

            {!user && (
              <div className="bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg p-3 text-xs text-[#5C5750] flex items-center justify-between gap-3">
                <span>Sign in with Google to update live conditions.</span>
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="px-3 py-1.5 bg-[#1B4332] text-white rounded-md font-medium whitespace-nowrap cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pulse-wifi" className="block text-xs font-medium text-[#1A1816] mb-1">
                  Wi-Fi speed (Mbps)
                </label>
                <input
                  id="pulse-wifi"
                  type="number"
                  min={1}
                  max={2000}
                  required
                  value={pulseWifi}
                  onChange={(e) => setPulseWifi(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="pulse-category" className="block text-xs font-medium text-[#1A1816] mb-1">
                  Pin category
                </label>
                <select
                  id="pulse-category"
                  value={pulseCategory}
                  onChange={(e) => setPulseCategory(e.target.value as CafeCategory)}
                  className="w-full h-10 px-2.5 text-sm bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
                >
                  <option value="quiet_study">Quiet Study</option>
                  <option value="fast_wifi">Fast Wi-Fi</option>
                  <option value="roastery">Roastery</option>
                  <option value="patio">Patio</option>
                </select>
              </div>

              <div>
                <label htmlFor="pulse-noise" className="block text-xs font-medium text-[#1A1816] mb-1">
                  Noise level
                </label>
                <select
                  id="pulse-noise"
                  value={pulseNoise}
                  onChange={(e) => setPulseNoise(e.target.value as NoiseLevel)}
                  className="w-full h-10 px-2.5 text-sm bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
                >
                  <option value="quiet">Quiet</option>
                  <option value="moderate">Moderate</option>
                  <option value="lively">Lively</option>
                </select>
              </div>

              <div>
                <label htmlFor="pulse-crowd" className="block text-xs font-medium text-[#1A1816] mb-1">
                  Current crowd
                </label>
                <select
                  id="pulse-crowd"
                  value={pulseCrowd}
                  onChange={(e) => setPulseCrowd(e.target.value as CrowdLevel)}
                  className="w-full h-10 px-2.5 text-sm bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
                >
                  <option value="calm">Calm</option>
                  <option value="busy">Busy</option>
                  <option value="packed">Packed</option>
                </select>
              </div>

              <div>
                <label htmlFor="pulse-seating" className="block text-xs font-medium text-[#1A1816] mb-1">
                  Seating availability
                </label>
                <select
                  id="pulse-seating"
                  value={pulseSeating}
                  onChange={(e) => setPulseSeating(e.target.value as SeatingLevel)}
                  className="w-full h-10 px-2.5 text-sm bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
                >
                  <option value="plenty">Open seats</option>
                  <option value="limited">Limited seats</option>
                  <option value="full">Full</option>
                </select>
              </div>

              <div>
                <label htmlFor="pulse-outlets" className="block text-xs font-medium text-[#1A1816] mb-1">
                  Power outlets
                </label>
                <select
                  id="pulse-outlets"
                  value={pulseOutlets}
                  onChange={(e) => setPulseOutlets(e.target.value as OutletLevel)}
                  className="w-full h-10 px-2.5 text-sm bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
                >
                  <option value="plenty">Many outlets</option>
                  <option value="some">Some outlets</option>
                  <option value="scarce">Few outlets</option>
                </select>
              </div>
            </div>

            {pulseFeedback && (
              <p
                role="status"
                className={`text-xs font-medium ${
                  pulseFeedback.type === 'ok' ? 'text-[#1B4332]' : 'text-[#8B3A2E]'
                }`}
              >
                {pulseFeedback.text}
              </p>
            )}

            <button
              type="submit"
              disabled={pulseSaving}
              className="w-full h-10 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#143325] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {pulseSaving ? 'Saving update...' : 'Publish live update'}
            </button>
          </form>
        )}

        {activeTab === 'review' && (
          <form onSubmit={handleReviewSubmit} className="space-y-4">
            {!user && (
              <div className="bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg p-3 text-xs text-[#5C5750] flex items-center justify-between gap-3">
                <span>Sign in with Google to submit a review and photo card.</span>
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="px-3 py-1.5 bg-[#1B4332] text-white rounded-md font-medium whitespace-nowrap cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            )}

            {/* Star rating selector */}
            <div>
              <span className="block text-xs font-medium text-[#1A1816] mb-1.5">Your rating</span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRating(value)}
                    aria-label={`Rate ${value} out of 5 stars`}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        value <= rating ? 'text-[#B5651D]' : 'text-[#D4CFC6]'
                      }`}
                      fill={value <= rating ? 'currentColor' : 'none'}
                    />
                  </button>
                ))}
                <span className="font-mono tabular-nums text-xs text-[#5C5750] ml-1">
                  {rating}.0 / 5
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="review-title" className="block text-xs font-medium text-[#1A1816] mb-1">
                Headline
              </label>
              <input
                id="review-title"
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Sunlit corner table with steady Wi-Fi"
                className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="review-comment" className="block text-xs font-medium text-[#1A1816] mb-1">
                Notes for remote workers
              </label>
              <textarea
                id="review-comment"
                required
                maxLength={1000}
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share outlet locations, call friendliness, coffee quality, and best hours..."
                className="w-full p-3 text-sm bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="review-wifi" className="block text-xs font-medium text-[#1A1816] mb-1">
                  Wi-Fi Mbps
                </label>
                <input
                  id="review-wifi"
                  type="number"
                  min={1}
                  max={2000}
                  required
                  value={wifiInput}
                  onChange={(e) => setWifiInput(e.target.value)}
                  className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="review-noise" className="block text-xs font-medium text-[#1A1816] mb-1">
                  Noise
                </label>
                <select
                  id="review-noise"
                  value={noiseInput}
                  onChange={(e) => setNoiseInput(e.target.value as NoiseLevel)}
                  className="w-full h-9 px-2 text-xs bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
                >
                  <option value="quiet">Quiet</option>
                  <option value="moderate">Moderate</option>
                  <option value="lively">Lively</option>
                </select>
              </div>
              <div>
                <label htmlFor="review-seating" className="block text-xs font-medium text-[#1A1816] mb-1">
                  Seating
                </label>
                <select
                  id="review-seating"
                  value={seatingInput}
                  onChange={(e) => setSeatingInput(e.target.value as SeatingLevel)}
                  className="w-full h-9 px-2 text-xs bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
                >
                  <option value="plenty">Open seats</option>
                  <option value="limited">Limited seats</option>
                  <option value="full">Full</option>
                </select>
              </div>
              <div>
                <label htmlFor="review-crowd" className="block text-xs font-medium text-[#1A1816] mb-1">
                  Crowd
                </label>
                <select
                  id="review-crowd"
                  value={crowdInput}
                  onChange={(e) => setCrowdInput(e.target.value as CrowdLevel)}
                  className="w-full h-9 px-2 text-xs bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
                >
                  <option value="calm">Calm</option>
                  <option value="busy">Busy</option>
                  <option value="packed">Packed</option>
                </select>
              </div>
            </div>

            {/* Photo Card upload or editorial card picker */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#1A1816]">Photo card (optional)</span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4332] hover:underline cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Upload photo
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />
              </div>

              {uploadedPhoto ? (
                <div className="relative">
                  <img
                    src={uploadedPhoto}
                    alt="Uploaded coffee shop preview"
                    className="w-full h-36 object-cover rounded-lg border border-[#E6E2DC]"
                  />
                  <button
                    type="button"
                    onClick={() => setUploadedPhoto(null)}
                    aria-label="Remove uploaded photo"
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white text-[#1A1816] flex items-center justify-center shadow-sm cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="text"
                    maxLength={120}
                    value={photoCaption}
                    onChange={(e) => setPhotoCaption(e.target.value)}
                    placeholder="Caption this photo..."
                    className="mt-2 w-full h-9 px-3 text-xs bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {EDITORIAL_PHOTO_OPTIONS.map((opt) => {
                    const selected = presetPhotoKey === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setPresetPhotoKey(selected ? '' : opt.key)}
                        className={`rounded-lg overflow-hidden border-2 transition-colors cursor-pointer ${
                          selected ? 'border-[#1B4332]' : 'border-transparent hover:border-[#D4CFC6]'
                        }`}
                        title={`Attach "${opt.label}" card`}
                      >
                        <img
                          src={opt.src}
                          alt={opt.label}
                          className="w-full h-14 object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {reviewFeedback && (
              <p
                role="status"
                className={`text-xs font-medium ${
                  reviewFeedback.type === 'ok' ? 'text-[#1B4332]' : 'text-[#8B3A2E]'
                }`}
              >
                {reviewFeedback.text}
              </p>
            )}

            <button
              type="submit"
              disabled={reviewSaving}
              className="w-full h-10 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#143325] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {reviewSaving ? 'Publishing review...' : 'Post review & update status'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
