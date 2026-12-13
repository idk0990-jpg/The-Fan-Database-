# Security Specification (`firestore.rules`)

## 1. Data Invariants
- All public encyclopedic collections (`/profiles`, `/news`, `/images`, `/config`) must explicitly declare `isPublic: true` so `allow get` and `allow list` rules evaluate `resource.data.isPublic == true` instead of blanket open reads.
- Every document ID path variable must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, length 1–128) on `get`, `create`, `update`, and `delete`.
- All profile writes, category updates (`config/app`), news edits/deletes, image deletions, and `/trash` access are strictly restricted to verified administrators (`isAdmin()`).
- Public news creation (`/news/{articleId}` `create`) and image upload (`/images/{imageId}` `create`) are strictly schema-validated, size-bounded (`dataUrl <= 900000` chars starting with `data:image/`), key-restricted (`hasAll` + `hasOnly`), and server-timestamped (`serverCreatedAt == request.time`), with immutable `createdAt` and `serverCreatedAt` on updates.
- `/trash/{trashId}` is strictly isolated to `isAdmin()`.

## 2. Dirty Dozen Attack Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated `create` on `/profiles/evil` with valid profile payload -> Denied (`isAdmin()` required).
2. Unauthenticated `update` on `/profiles/seed-arthur-vance` changing `name` -> Denied (`isAdmin()` required).
3. Unauthenticated `delete` on `/news/seed-news-centennial` -> Denied (`isAdmin()` required).
4. Unauthenticated `read` or `write` on `/trash/item1` -> Denied (`isAdmin()` required).
5. Non-admin Google user (`other@example.com`) `update` on `/config/app` -> Denied (`isAdmin()` required).
6. Unverified email admin token (`email_verified: false`) `create` on `/profiles/p1` -> Denied (`email_verified == true` required).
7. Shadow field injection on `/news/n1` `create` (`{ ...validNews, isAdmin: true }`) -> Denied (`hasOnly` rejects extra key).
8. Oversized string on `/news/n1` `create` (`title` > 300 chars or `body` > 100,000 chars) -> Denied (`.size()` check).
9. Oversized or non-image payload on `/images/img1` `create` (`dataUrl: "https://evil.com"` or > 900,000 chars) -> Denied (`matches('^data:image/.*')` & `.size()`).
10. Poisoned document ID on `/news/bad..id` (`..` or > 128 chars) -> Denied (`isValidId()`).
11. Client-forged `serverCreatedAt` on `/news/n1` `create` (not `request.time`) -> Denied (`== request.time`).
12. `list` query on `/profiles` or `/news` without `isPublic == true` constraint -> Denied (`resource.data.isPublic == true || isAdmin()`).
