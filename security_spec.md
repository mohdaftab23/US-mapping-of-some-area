# Security Specification — Third Place

## 1. Data Invariants
1. Every document ID (`placeId`, `reviewId`, `photoId`, `bookmarkId`, `userId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters long.
2. Public community reads (`spotStatuses`, `reviews`, `reviewPhotos`) require `resource.data.visibility == 'public'` on list queries; clients explicitly filter `where('visibility', '==', 'public')`.
3. All writes require an authenticated user with a verified email (`request.auth != null && request.auth.token.email_verified == true`).
4. Author/owner identity fields (`authorId`, `userId`, `updatedBy`) must match `request.auth.uid` on create and remain immutable on update.
5. Timestamps (`createdAt`, `updatedAt`) must strictly equal `request.time`.
6. Shadow fields are blocked on both create (`hasAll` + `hasOnly`) and update (`affectedKeys().hasOnly(...)`).
7. Uploaded photo data is isolated in `/reviewPhotos/{photoId}` and strictly bounded to `<= 85000` characters (`data:image/jpeg;base64,...` or `https://...`).
8. Bookmarks (`/bookmarks/{bookmarkId}`) are strictly private to their owner (`resource.data.userId == request.auth.uid`).
9. Public user profiles contain zero email addresses, phone numbers, or sensitive PII.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/reviews/r1` (no auth token).
2. Unverified email write to `/reviews/r1` (`email_verified: false`).
3. Identity spoofing on `/reviews/r1` (`authorId: "other-uid"`).
4. Shadow field injection on `/reviews/r1` (`isAdmin: true` added).
5. Out-of-bounds rating on `/reviews/r1` (`rating: 99`).
6. Oversized comment on `/reviews/r1` (`comment` > 1000 chars).
7. Poisoned document ID on `/spotStatuses/bad id with spaces!`.
8. Client-spoofed timestamp on `/spotStatuses/ChIJ123` (`updatedAt` != `request.time`).
9. Non-owner reading another user's `/bookmarks/other_place1`.
10. Cross-user deletion of `/reviews/someone_elses_review`.
11. Oversized photo payload on `/reviewPhotos/p1` (`imageData` > 85000 chars) or non-image scheme (`javascript:...`).
12. Unfiltered list query on `/bookmarks` without `where('userId', '==', uid)`.
