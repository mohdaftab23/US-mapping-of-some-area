import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  CafeCategory,
  CafeReview,
  CrowdLevel,
  NoiseLevel,
  OutletLevel,
  ReviewPhotoCard,
  SeatingLevel,
  SpotCommunityStatus,
  UserBookmark,
} from '../types/cafe';
import {
  computeUpdatedRatingStats,
  isValidFirestoreId,
  isValidPhotoCardPayload,
  validateReviewDraft,
  validateStatusPulse,
} from '../utils/cafeLogic';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function syncUserProfile(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const path = 'users';
  const rawPhoto = user.photoURL ?? '';
  const safePhoto = rawPhoto.startsWith('https://') && rawPhoto.length <= 400 ? rawPhoto : '';
  const displayName = (user.displayName || 'Coffee Explorer').trim().slice(0, 80);

  try {
    await setDoc(
      doc(db, path, user.uid),
      {
        userId: user.uid,
        displayName,
        photoURL: safePhoto,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${user.uid}`);
  }
}

export function subscribeSpotStatuses(
  onUpdate: (statuses: Record<string, SpotCommunityStatus>) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'spotStatuses';
  const q = query(collection(db, path), where('visibility', '==', 'public'), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const record: Record<string, SpotCommunityStatus> = {};
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        record[docSnap.id] = {
          placeId: String(d.placeId ?? docSnap.id),
          visibility: 'public',
          wifiMbps: Number(d.wifiMbps ?? 50),
          noiseLevel: (d.noiseLevel ?? 'moderate') as NoiseLevel,
          seatingLevel: (d.seatingLevel ?? 'limited') as SeatingLevel,
          crowdLevel: (d.crowdLevel ?? 'busy') as CrowdLevel,
          categoryOverride: (d.categoryOverride ?? 'fast_wifi') as CafeCategory,
          powerOutlets: (d.powerOutlets ?? 'some') as OutletLevel,
          avgCommunityRating: Number(d.avgCommunityRating ?? 0),
          reviewCount: Number(d.reviewCount ?? 0),
          updatedBy: String(d.updatedBy ?? ''),
          updatedAtMillis: toMillis(d.updatedAt),
        };
      });
      onUpdate(record);
    },
    (error) => {
      console.error('spotStatuses listener error:', error);
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

export function subscribeRecentReviews(
  onUpdate: (reviews: CafeReview[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'reviews';
  const q = query(collection(db, path), where('visibility', '==', 'public'), limit(80));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CafeReview[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          placeId: String(d.placeId ?? ''),
          visibility: 'public',
          authorId: String(d.authorId ?? ''),
          authorName: String(d.authorName ?? 'Community Member'),
          rating: Number(d.rating ?? 0),
          title: String(d.title ?? ''),
          comment: String(d.comment ?? ''),
          wifiMbps: Number(d.wifiMbps ?? 0),
          noiseLevel: (d.noiseLevel ?? 'moderate') as NoiseLevel,
          seatingLevel: (d.seatingLevel ?? 'limited') as SeatingLevel,
          crowdLevel: (d.crowdLevel ?? 'busy') as CrowdLevel,
          hasPhotoCard: Boolean(d.hasPhotoCard),
          photoCardId: String(d.photoCardId ?? ''),
          presetPhotoKey: String(d.presetPhotoKey ?? ''),
          createdAtMillis: toMillis(d.createdAt),
        });
      });
      list.sort((a, b) => b.createdAtMillis - a.createdAtMillis);
      onUpdate(list);
    },
    (error) => {
      console.error('reviews listener error:', error);
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

export function subscribeReviewPhotos(
  onUpdate: (photos: Record<string, ReviewPhotoCard>) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'reviewPhotos';
  const q = query(collection(db, path), where('visibility', '==', 'public'), limit(60));
  return onSnapshot(
    q,
    (snapshot) => {
      const record: Record<string, ReviewPhotoCard> = {};
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        record[docSnap.id] = {
          id: docSnap.id,
          reviewId: String(d.reviewId ?? ''),
          placeId: String(d.placeId ?? ''),
          visibility: 'public',
          authorId: String(d.authorId ?? ''),
          caption: String(d.caption ?? ''),
          imageData: String(d.imageData ?? ''),
          createdAtMillis: toMillis(d.createdAt),
        };
      });
      onUpdate(record);
    },
    (error) => {
      console.error('reviewPhotos listener error:', error);
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

export function subscribeUserBookmarks(
  userId: string,
  onUpdate: (bookmarks: Record<string, UserBookmark>) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'bookmarks';
  const q = query(collection(db, path), where('userId', '==', userId), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const record: Record<string, UserBookmark> = {};
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const placeId = String(d.placeId ?? '');
        if (!placeId) return;
        record[placeId] = {
          id: docSnap.id,
          userId: String(d.userId ?? userId),
          placeId,
          note: String(d.note ?? ''),
          lat: Number(d.lat ?? 0),
          lng: Number(d.lng ?? 0),
          createdAtMillis: toMillis(d.createdAt),
        };
      });
      onUpdate(record);
    },
    (error) => {
      console.error('bookmarks listener error:', error);
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

export async function updateLiveSpotStatus(params: {
  placeId: string;
  wifiMbps: number;
  noiseLevel: NoiseLevel;
  seatingLevel: SeatingLevel;
  crowdLevel: CrowdLevel;
  categoryOverride: CafeCategory;
  powerOutlets: OutletLevel;
  existingStatus?: SpotCommunityStatus;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to update live spot conditions.');
  if (!user.emailVerified) throw new Error('Verified Google account required to contribute.');

  const validationError = validateStatusPulse(params);
  if (validationError) throw new Error(validationError);

  const path = 'spotStatuses';
  const ref = doc(db, path, params.placeId);

  try {
    await setDoc(ref, {
      placeId: params.placeId,
      visibility: 'public',
      wifiMbps: Math.round(params.wifiMbps),
      noiseLevel: params.noiseLevel,
      seatingLevel: params.seatingLevel,
      crowdLevel: params.crowdLevel,
      categoryOverride: params.categoryOverride,
      powerOutlets: params.powerOutlets,
      avgCommunityRating: params.existingStatus?.avgCommunityRating ?? 0,
      reviewCount: params.existingStatus?.reviewCount ?? 0,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${params.placeId}`);
  }
}

export async function submitCommunityReview(params: {
  placeId: string;
  rating: number;
  title: string;
  comment: string;
  wifiMbps: number;
  noiseLevel: NoiseLevel;
  seatingLevel: SeatingLevel;
  crowdLevel: CrowdLevel;
  categoryOverride: CafeCategory;
  powerOutlets: OutletLevel;
  uploadedImageData?: string | null;
  photoCaption?: string;
  presetPhotoKey?: string;
  existingStatus?: SpotCommunityStatus;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to submit a review.');
  if (!user.emailVerified) throw new Error('Verified Google account required to post reviews.');

  const validationError = validateReviewDraft(params);
  if (validationError) throw new Error(validationError);

  const hasUploadedPhoto = Boolean(
    params.uploadedImageData && isValidPhotoCardPayload(params.uploadedImageData)
  );
  if (params.uploadedImageData && !hasUploadedPhoto) {
    throw new Error('Photo card must be a valid HTTPS URL or JPEG image under 85 KB.');
  }

  const reviewId = makeDocId('rev');
  const photoCardId = hasUploadedPhoto ? makeDocId('pho') : '';
  const authorName = (user.displayName || 'Coffee Explorer').trim().slice(0, 80);
  const safeTitle = params.title.trim().slice(0, 120);
  const safeComment = params.comment.trim().slice(0, 1000);
  const safePreset = (params.presetPhotoKey ?? '').trim().slice(0, 40);

  const { avgCommunityRating, reviewCount } = computeUpdatedRatingStats(
    params.existingStatus,
    params.rating
  );

  const batch = writeBatch(db);
  batch.set(doc(db, 'reviews', reviewId), {
    placeId: params.placeId,
    visibility: 'public',
    authorId: user.uid,
    authorName,
    rating: Math.round(params.rating),
    title: safeTitle,
    comment: safeComment,
    wifiMbps: Math.round(params.wifiMbps),
    noiseLevel: params.noiseLevel,
    seatingLevel: params.seatingLevel,
    crowdLevel: params.crowdLevel,
    hasPhotoCard: hasUploadedPhoto || safePreset.length > 0,
    photoCardId,
    presetPhotoKey: safePreset,
    createdAt: serverTimestamp(),
  });

  if (hasUploadedPhoto && params.uploadedImageData) {
    batch.set(doc(db, 'reviewPhotos', photoCardId), {
      reviewId,
      placeId: params.placeId,
      visibility: 'public',
      authorId: user.uid,
      caption: (params.photoCaption ?? safeTitle).trim().slice(0, 120),
      imageData: params.uploadedImageData,
      createdAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'spotStatuses', params.placeId), {
    placeId: params.placeId,
    visibility: 'public',
    wifiMbps: Math.round(params.wifiMbps),
    noiseLevel: params.noiseLevel,
    seatingLevel: params.seatingLevel,
    crowdLevel: params.crowdLevel,
    categoryOverride: params.categoryOverride,
    powerOutlets: params.powerOutlets,
    avgCommunityRating,
    reviewCount,
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reviews/${reviewId}`);
  }
}

export async function deleteCommunityReview(review: CafeReview): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== review.authorId) {
    throw new Error('You can only delete your own reviews.');
  }
  try {
    await deleteDoc(doc(db, 'reviews', review.id));
    if (review.photoCardId && isValidFirestoreId(review.photoCardId)) {
      await deleteDoc(doc(db, 'reviewPhotos', review.photoCardId)).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${review.id}`);
  }
}

export async function toggleBookmark(params: {
  placeId: string;
  lat: number;
  lng: number;
  currentlySaved: boolean;
  note?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to save coffee shops.');
  if (!isValidFirestoreId(params.placeId)) throw new Error('Invalid place identifier.');

  const bookmarkId = `${user.uid}_${params.placeId}`;
  const ref = doc(db, 'bookmarks', bookmarkId);

  try {
    if (params.currentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        userId: user.uid,
        placeId: params.placeId,
        note: (params.note ?? '').trim().slice(0, 240),
        lat: params.lat,
        lng: params.lng,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bookmarks/${bookmarkId}`);
  }
}

export async function updateBookmarkNote(placeId: string, note: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to edit notes.');
  const bookmarkId = `${user.uid}_${placeId}`;
  try {
    await updateDoc(doc(db, 'bookmarks', bookmarkId), {
      note: note.trim().slice(0, 240),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookmarks/${bookmarkId}`);
  }
}

export async function fetchReviewsForSpotOnce(placeId: string): Promise<CafeReview[]> {
  const q = query(
    collection(db, 'reviews'),
    where('visibility', '==', 'public'),
    where('placeId', '==', placeId),
    limit(25)
  );
  try {
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          placeId: String(d.placeId ?? ''),
          visibility: 'public' as const,
          authorId: String(d.authorId ?? ''),
          authorName: String(d.authorName ?? 'Community Member'),
          rating: Number(d.rating ?? 0),
          title: String(d.title ?? ''),
          comment: String(d.comment ?? ''),
          wifiMbps: Number(d.wifiMbps ?? 0),
          noiseLevel: (d.noiseLevel ?? 'moderate') as NoiseLevel,
          seatingLevel: (d.seatingLevel ?? 'limited') as SeatingLevel,
          crowdLevel: (d.crowdLevel ?? 'busy') as CrowdLevel,
          hasPhotoCard: Boolean(d.hasPhotoCard),
          photoCardId: String(d.photoCardId ?? ''),
          presetPhotoKey: String(d.presetPhotoKey ?? ''),
          createdAtMillis: toMillis(d.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}
