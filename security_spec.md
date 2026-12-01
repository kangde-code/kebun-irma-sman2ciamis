# Security Specification — Kebun Ekskul IRMA Nurul Ihsan

## 1. Data Invariants
1. Every document written to Firestore MUST originate from an authenticated user with a verified email (`request.auth != null && request.auth.token.email_verified == true`).
2. `authorUid` on creation MUST equal `request.auth.uid`, and `authorUid` + `createdAt` MUST remain immutable on update.
3. Server timestamps (`createdAt == request.time` on create, `updatedAt == request.time` on create/update) MUST be enforced by rules.
4. Document IDs MUST match `^[a-zA-Z0-9_-]+$` and be `<= 128` characters to block path-poisoning attacks.
5. Every string and array MUST have strict upper `.size()` bounds to prevent Denial-of-Wallet 1MB payload injections.
6. Only `plants` (`resource.data.isPublic == true`) and `/test/connection` are readable without sign-in so QR plant passport scanning works seamlessly; all operational collections (`journals`, `careReminders`, `harvests`, `finances`, `photos`, `weeklyReports`, `clubConfig`) require verified authentication and `resource.data.isClubShared == true`.
7. No PII (`email`, `phone`, `address`) is stored in shared collections; admin privilege is checked strictly via `/admins/$(request.auth.uid)` or verified runtime email `kangdedecms@gmail.com`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Write**: Create journal entry with `request.auth == null`.
2. **Unverified Email Write**: Create journal entry with `email_verified: false`.
3. **Identity Spoofing**: Create harvest with `authorUid: "other-uid"` != `request.auth.uid`.
4. **Shadow Field Injection**: Create journal with extra ghost key `isVerifiedAdmin: true` (blocked by `hasOnly`).
5. **Path ID Poisoning**: Write `/journals/bad..id$123` (blocked by `isValidId`).
6. **Client Timestamp Forgery**: Create journal with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. **Oversized Image/String Injection**: Create photo with `imageUrl` > 200,000 bytes or `caption` > 500 chars.
8. **Invalid Enum Injection**: Create harvest with `quality: "Super"` outside `['Baik', 'Sedang', 'Kurang']`.
9. **Immutable Owner Mutation**: Update another user's journal attempting to overwrite `authorUid` or `createdAt`.
10. **Unauthorized Delete**: Non-owner, non-admin member attempting to delete another member's financial record.
11. **Non-Verified Bulk List**: Unauthenticated client attempting `list` on `/finances` or `/journals`.
12. **Type Confusion**: Update `weightGrams` with a string `"1000"` instead of `int`.
