# Grainfree Table — Security Specification (Phase 0)

## 1. Data Invariants
1. **Master Gate Isolation**: No user may read or write any document inside `/households/{householdId}` or its subcollections (`/members`, `/meals`, `/accounts`) unless a matching account document exists at `/households/{householdId}/accounts/{request.auth.uid}`.
2. **Owner & Invite Verification**: A user can only create `/households/{householdId}/accounts/{uid}` for themselves (`uid == request.auth.uid`) if either:
   - They are the household `ownerId` creating their own `'owner'` record, OR
   - They provide the exact `inviteCode` matching the existing `/households/{householdId}` document and set `role == 'member'`.
3. **No Privilege Escalation**: A `'member'` cannot self-assign `role: 'owner'`, cannot change the household `ownerId`, and cannot remove the household owner.
4. **Private User Mapping**: `/users/{userId}` is strictly owner-only (`request.auth.uid == userId`); no list access is allowed.
5. **Non-Enumerable Invites**: `/invites/{inviteCode}` forbids `list` queries so invite codes cannot be scraped; only direct `get` by exact invite code is permitted to verified signed-in users.
6. **Immutable Provenance & Strict Server Timestamps**: `ownerId`, `createdBy`, `uid`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
7. **Volumetric & Key Guarding**: Every string has `.size()` bounds, every array has a maximum `.size()` and index-0 type guard when non-empty, every path variable passes `isValidId()`, and every create/update enforces strict `hasOnly()` key whitelists.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

| # | Attack Vector | Target Path | Adversarial Payload / Action | Expected Gate |
|---|---|---|---|---|
| 1 | Shadow Field Injection | `/households/{hid}/members/{mid}` | Valid member payload + `{ isAdmin: true }` | `keys().hasOnly(...)` rejects shadow keys |
| 2 | Unverified Email Spoof | `/households/{hid}` | Create household with `email_verified: false` | `isVerifiedUser()` blocks unverified tokens |
| 3 | Unauthorized Household Read | `/households/{hid}/members/{mid}` | User not in `/accounts/{uid}` attempts `get` | `isHouseholdAccount(hid)` Master Gate denies |
| 4 | Invite Code Scraping | `/invites` | Authenticated user attempts `list` query | `allow list: if false` blocks enumeration |
| 5 | Self-Assigned Owner Role | `/households/{hid}/accounts/{uid}` | Non-owner joins with valid inviteCode but `{ role: "owner" }` | Role gate requires `role == "member"` for non-owners |
| 6 | Wrong Invite Code Join | `/households/{hid}/accounts/{uid}` | Non-member joins with `{ inviteCode: "WRONG99", role: "member" }` | Relational `get(household).data.inviteCode` rejects |
| 7 | Path Variable Poisoning | `/households/{150-char-junk}/members/{mid}` | Document ID > 128 chars or containing `$` / spaces | `isValidId()` rejects malformed IDs |
| 8 | Cross-User Profile Read | `/users/{otherUid}` | User A attempts `get` on User B's `/users/{otherUid}` | `isOwner(userId)` blocks cross-user reads |
| 9 | Immutable Field Tampering | `/households/{hid}` | Update household changing `ownerId` or `createdAt` | `affectedKeys().hasOnly(...)` + immutability rejects |
| 10 | Client Timestamp Forgery | `/households/{hid}/meals/{mealId}` | Create meal with client timestamp instead of `request.time` | `incoming().createdAt == request.time` rejects |
| 11 | Array / String DoS Overflow | `/households/{hid}/members/{mid}` | `goals` array with 15 items (> 12 max) or `dietaryNotes` > 300 chars | `.size()` bounds in `isValidMemberProfile()` reject |
| 12 | Value Type Poisoning on Update | `/households/{hid}/meals/{mealId}` | Update whitelisted field `rating` to `12345` or `"invalid"` | `isValidSavedMeal(incoming())` wraps update and rejects |
