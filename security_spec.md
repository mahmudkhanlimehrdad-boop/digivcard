# Security Specification & Invariants

## 1. Data Invariants
1. A user profile at `/users/{userId}` can only be read, created, and updated by the authenticated user whose `request.auth.uid == userId`.
2. A business card at `/cards/{cardId}` must have `ownerId == request.auth.uid` on creation, `ownerId` is immutable on update, and only the card owner can list, update, or delete it.
3. Public slug index `/slugs/{slug}` maps a unique lowercase slug to `{ slug, cardId, ownerId }`, allowing single-document `get` lookups for `/c/{slug}` without exposing a list query over all users' cards. Only the owner of the referenced card can create or delete their slug mapping.
4. Card analytics `/cardStats/{cardId}` can only be read (`get` / `list`) by `ownerId == request.auth.uid`. Public visitors may increment counters (`totalViews`, `totalCalls`, `totalSms`, `totalShares`, `totalVCardDownloads`, `totalMapClicks`) strictly by `+1` per action while keeping `cardId` and `ownerId` immutable.
5. Payment transactions at `/paymentTransactions/{txId}` belong strictly to `userId == request.auth.uid` for read, list, and write, with immutable `userId` and `createdAt`, and terminal state locking once `status == 'verified'`.
6. Firebase Storage paths `/cards/{userId}/{cardId}/{fileName}` allow public reads of card assets and strictly restrict image uploads/deletes (`<= 2MB`, `image/*`) to `request.auth.uid == userId`.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated `create` on `/cards/card_1` -> Denied (not signed in).
2. Authenticated user `uid_A` attempts `create` on `/cards/card_1` with `ownerId: "uid_B"` -> Denied (identity spoofing).
3. Authenticated user `uid_A` attempts `update` on `/cards/card_1` owned by `uid_B` -> Denied (non-owner edit).
4. Authenticated user `uid_A` attempts `delete` on `/cards/card_1` owned by `uid_B` -> Denied (non-owner delete).
5. Authenticated user `uid_A` attempts `update` on `/cards/card_1` injecting shadow field `isVerified: true` -> Denied (`affectedKeys().hasOnly(...)` rejects shadow keys).
6. Authenticated user `uid_A` attempts `update` on `/cards/card_1` changing `ownerId` -> Denied (immutable `ownerId`).
7. Authenticated user `uid_A` attempts `create` on `/cards/invalid$id` with invalid ID characters or >128 chars -> Denied (`isValidId` fails).
8. Authenticated user `uid_A` attempts `get` on `/users/uid_B` -> Denied (PII isolation).
9. Authenticated user `uid_A` attempts `list` on `/cards` without matching `ownerId == request.auth.uid` -> Denied (`allow list` enforces `resource.data.ownerId`).
10. Visitor attempts `update` on `/cardStats/card_1` setting `totalViews: 99999` or decrementing -> Denied (only `+1` increments allowed).
11. Authenticated user `uid_A` attempts `create` on `/slugs/taken-slug` pointing to a card owned by `uid_B` -> Denied (`ownerId` + card `get()` check).
12. Authenticated user `uid_A` attempts `update` on `/paymentTransactions/tx_1` after `status == 'verified'` -> Denied (terminal state lock).
