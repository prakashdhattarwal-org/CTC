# CTC Transport Management System — Security Specification

## 1. Data Invariants

1. **Authenticated & Verified Access**: Every read or write requires an authenticated user with a verified email (`request.auth.token.email_verified == true`), except default-deny catch-all.
2. **Role & Privilege Isolation**: Users cannot self-assign `admin` role or modify `role`, `status`, or `canEditEntries` on their own `/users/{userId}` document. Only verified Admins (bootstrapped admin or registered in `/admins/{uid}`) may create/update user roles, statuses, or `/admins/{uid}` records.
3. **PII Isolation**: `/users/{userId}` contains `email` and `fullName`. `get` is restricted to `isOwner(userId) || isAdmin()`, and `list` is restricted to `resource.data.uid == request.auth.uid || isAdmin()`. Operational operator dropdowns read from `/operators` (non-PII).
4. **Global RST Uniqueness & Atomicity**: Creating a `/vehicleEntries/{entryId}` document requires atomically reserving `/rstRegistry/{normalizedRstNumber}` (`existsAfter`), and creating `/rstRegistry/{normalizedRstNumber}` requires atomically creating `/vehicleEntries/{entryId}` (`existsAfter`).
5. **Weight & Charge Integrity**: `grossWeight >= 0`, `tareWeight >= 0`, `tareWeight <= grossWeight`, `netWeight >= 0`, `charge1 >= 0`, `charge2 >= 0`, `totalCharge >= 0`, and `weightUnit in ['KG', 'Ton']`.
6. **Immutability & Temporal Integrity**: `createdAt` must equal `request.time` on creation and never change on update. `updatedAt` must equal `request.time` on both creation and update. `createdBy` must equal `request.auth.uid` on creation and remain immutable.
7. **Immutable Audit Logs**: `/activityLogs/{logId}` can only be created by the acting user (`userId == request.auth.uid`, `timestamp == request.time`), read only by Admins, and never updated or deleted.
8. **Soft Archival**: Only Admins may permanently delete `/vehicleEntries` or `/rstRegistry` locks. Operators cannot permanently delete records.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Privilege Escalation on Self-Create**: Non-admin user attempts `create /users/{uid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
2. **Self-Role Update**: Operator attempts `update /users/{uid}` changing `role: "admin"` or `canEditEntries: true`. Expected: `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to `create /vehicleEntries/{id}`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User includes an undocumented ghost field `isApprovedBySystem: true` on `/vehicleEntries/{id}` create. Expected: `PERMISSION_DENIED`.
5. **Orphaned Vehicle Entry Without RST Lock**: User attempts to `create /vehicleEntries/{id}` without atomically creating `/rstRegistry/{normalizedRstNumber}` in the same transaction. Expected: `PERMISSION_DENIED`.
6. **Identity Spoofing on Entry Create**: Operator A sets `createdBy: "operator_B_uid"` when creating `/vehicleEntries/{id}`. Expected: `PERMISSION_DENIED`.
7. **Negative / Invalid Weight Manipulation**: User attempts `create /vehicleEntries/{id}` with `tareWeight: 50, grossWeight: 30` (tare > gross). Expected: `PERMISSION_DENIED`.
8. **Timestamp Backdating**: User attempts `create /vehicleEntries/{id}` with a client-forged `createdAt` timestamp instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
9. **PII Scraping**: Operator attempts `get /users/{otherUserUid}` or `list /users` without owning the document. Expected: `PERMISSION_DENIED`.
10. **Unauthorized Permanent Delete**: Operator attempts `delete /vehicleEntries/{id}` or `delete /rstRegistry/{rst}`. Expected: `PERMISSION_DENIED`.
11. **Audit Log Tampering**: User attempts `update` or `delete` on `/activityLogs/{logId}` or creates a log with someone else's `userId`. Expected: `PERMISSION_DENIED`.
12. **Resource Poisoning via Oversized ID**: User attempts to write `/vehicleEntries/{150_char_id}` or inject invalid characters in path ID. Expected: `PERMISSION_DENIED`.
