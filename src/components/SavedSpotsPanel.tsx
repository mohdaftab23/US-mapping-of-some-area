import { useState } from 'react';
import type { User } from 'firebase/auth';
import { Bookmark, Footprints, Trash2 } from 'lucide-react';
import { EDITORIAL_PHOTOS } from '../constants/assets';
import { updateBookmarkNote } from '../services/communityService';
import type { EnrichedCafeSpot, UserBookmark } from '../types/cafe';

interface SavedSpotsPanelProps {
  user: User | null;
  bookmarks: UserBookmark[];
  cafesById: Record<string, EnrichedCafeSpot>;
  onSignIn: () => void;
  onExploreMap: () => void;
  onViewCafe: (placeId: string) => void;
  onPreviewRoute: (placeId: string) => void;
  onRemoveBookmark: (bookmark: UserBookmark) => void;
}

export function SavedSpotsPanel({
  user,
  bookmarks,
  cafesById,
  onSignIn,
  onExploreMap,
  onViewCafe,
  onPreviewRoute,
  onRemoveBookmark,
}: SavedSpotsPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const saveNote = async (placeId: string) => {
    await updateBookmarkNote(placeId, noteDraft);
    setEditingId(null);
  };

  return (
    <main className="flex-1 overflow-y-auto bg-[#FAF9F6]">
      <div className="max-w-4xl mx-auto px-4 md:px-6 py-8 md:py-10 space-y-6">
        <div className="border-b border-[#E6E2DC] pb-6">
          <h1 className="font-display text-3xl font-semibold text-[#1A1816] tracking-tight">
            Saved Spots
          </h1>
          <p className="text-sm text-[#5C5750] mt-1.5">
            Your private shortlist of dependable desks, fast connections, and quiet mornings.
          </p>
        </div>

        {!user ? (
          <div className="bg-white border border-[#E6E2DC] rounded-xl p-10 text-center max-w-lg mx-auto">
            <img
              src={EDITORIAL_PHOTOS.library}
              alt="Quiet coffee study corner"
              className="w-full h-44 object-cover rounded-lg mb-5"
            />
            <h2 className="font-display text-xl text-[#1A1816]">Sign in to save your rotation</h2>
            <p className="text-sm text-[#5C5750] mt-2 leading-relaxed">
              Bookmark coffee shops, store private desk notes, and access your list across sessions.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="mt-5 px-5 py-2.5 text-sm font-medium bg-[#1B4332] text-white rounded-lg hover:bg-[#143325] cursor-pointer"
            >
              Sign in with Google
            </button>
          </div>
        ) : bookmarks.length === 0 ? (
          <div className="bg-white border border-[#E6E2DC] rounded-xl p-10 text-center max-w-lg mx-auto">
            <Bookmark className="w-8 h-8 text-[#767068] mx-auto mb-3" />
            <h2 className="font-display text-xl text-[#1A1816]">No saved spots yet</h2>
            <p className="text-sm text-[#5C5750] mt-2 leading-relaxed">
              Tap the bookmark icon on any cafe card or pin to keep it handy here.
            </p>
            <button
              type="button"
              onClick={onExploreMap}
              className="mt-5 px-5 py-2.5 text-sm font-medium bg-[#1B4332] text-white rounded-lg hover:bg-[#143325] cursor-pointer"
            >
              Browse nearby cafes
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {bookmarks.map((bm) => {
              const cafe = cafesById[bm.placeId];
              const isEditing = editingId === bm.placeId;

              return (
                <article
                  key={bm.id}
                  className="bg-white border border-[#E6E2DC] rounded-xl p-5 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[#1A1816] truncate">
                        {cafe ? cafe.name : `Saved spot (${bm.placeId.slice(0, 12)})`}
                      </h3>
                      <p className="text-xs text-[#5C5750] mt-0.5 truncate">
                        {cafe ? cafe.address : `${bm.lat.toFixed(4)}, ${bm.lng.toFixed(4)}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveBookmark(bm)}
                      aria-label="Remove saved spot"
                      className="p-1.5 text-[#767068] hover:text-[#8B3A2E] rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        maxLength={240}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Add a personal note (e.g. outlets behind window bench)"
                        className="w-full h-9 px-3 text-xs bg-[#FAF9F6] border border-[#E6E2DC] rounded-lg"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void saveNote(bm.placeId)}
                          className="px-3 py-1.5 text-xs font-medium bg-[#1B4332] text-white rounded-md cursor-pointer"
                        >
                          Save note
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 text-xs font-medium text-[#5C5750] hover:text-[#1A1816] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4 text-xs">
                      <p className="text-[#5C5750] italic">
                        {bm.note || 'No personal note yet.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(bm.placeId);
                          setNoteDraft(bm.note);
                        }}
                        className="text-[#1B4332] font-medium hover:underline shrink-0 cursor-pointer"
                      >
                        {bm.note ? 'Edit note' : 'Add note'}
                      </button>
                    </div>
                  )}

                  {cafe && (
                    <div className="pt-3 border-t border-[#F2F0EC] flex items-center gap-4 text-xs">
                      <button
                        type="button"
                        onClick={() => onViewCafe(cafe.placeId)}
                        className="font-medium text-[#1A1816] hover:text-[#1B4332] cursor-pointer"
                      >
                        View details
                      </button>
                      <button
                        type="button"
                        onClick={() => onPreviewRoute(cafe.placeId)}
                        className="inline-flex items-center gap-1.5 font-medium text-[#1B4332] hover:underline cursor-pointer"
                      >
                        <Footprints className="w-3.5 h-3.5" />
                        Walk route
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
