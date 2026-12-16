# Security Specification — PS PaySlim (Banpasao School)

## 1. Data Invariants
1. **Identity Integrity**: Every `teachers/{teacherId}` and `teacherPrivate/{teacherId}` document must have `uid == teacherId == request.auth.uid`. Every `weightLogs/{logId}` must have `teacherId == request.auth.uid` on creation.
2. **Verified Gmail Only**: All reads/writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **PII Isolation**: `email` and `pinHash` live exclusively in `teacherPrivate/{teacherId}` and are readable only by the owner or `isAdmin()`. Public `teachers/{teacherId}` contains zero PII.
4. **Score & Weight Tamper Prevention**: Teachers cannot set or mutate `currentWeight`, `totalLostKg`, `totalLostPercent`, `xp`, `level`, or `approvedWeeksCount` on their own `teachers/{teacherId}` document after initial registration. Only `isAdmin()` (Director/Admin) can update official stats when verifying a weigh-in.
5. **Director Verification Gate**: All new `weightLogs/{logId}` must start with `status == 'pending'`, `isReviewed == false`, `reviewedBy == ''`, `directorComment == ''`. Teachers cannot self-approve. Once `status` becomes `'approved'` or `'rejected'`, teachers can no longer edit or delete that log (terminal state lock for non-admins).
6. **Director Passcode Protection**: Creating an `admins/{userId}` document requires matching the exact SHA-256 hash of the Director passcode (`Boss2026`), preventing unauthorized teachers from elevating themselves.
7. **Strict Timestamps & Key Whitelists**: All `createdAt` / `updatedAt` / `grantedAt` must equal `request.time`. All creates check `hasAll` + `hasOnly`, and all updates use action-based `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Spoof**: Write to `teachers/{uid}` with `email_verified: false`. -> Expect `PERMISSION_DENIED`.
2. **Ghost Field Injection (Shadow Update)**: Create `teachers/{uid}` with extra field `isDirector: true`. -> Expect `PERMISSION_DENIED`.
3. **Self-Score Inflation on Create**: Create `teachers/{uid}` with `totalLostKg: 25`, `level: 99`, `xp: 50000`. -> Expect `PERMISSION_DENIED`.
4. **Self-Score Tampering on Update**: Teacher updates `teachers/{uid}` changing `currentWeight` or `totalLostPercent`. -> Expect `PERMISSION_DENIED`.
5. **PII Cross-Read Attack**: Teacher A attempts `get` on `teacherPrivate/{teacherB}`. -> Expect `PERMISSION_DENIED`.
6. **Self-Approve Weight Log on Create**: Teacher creates `weightLogs/{id}` with `status: 'approved'`. -> Expect `PERMISSION_DENIED`.
7. **Self-Approve Weight Log on Update**: Teacher updates their pending `weightLogs/{id}` to `status: 'approved'`. -> Expect `PERMISSION_DENIED`.
8. **Post-Approval Edit/Delete**: Teacher modifies or deletes a `weightLogs/{id}` whose `status == 'approved'`. -> Expect `PERMISSION_DENIED`.
9. **Other Teacher Log Snooping (Pending)**: Teacher A runs `list` on `weightLogs` without filtering out others' pending logs. -> Expect `PERMISSION_DENIED`.
10. **Director Privilege Escalation (Wrong Passcode)**: Teacher writes `admins/{uid}` with `passcodeHash` of `"WrongPass"`. -> Expect `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Teacher creates `weightLogs/{id}` with backdated `createdAt`. -> Expect `PERMISSION_DENIED`.
12. **Resource Exhaustion / ID Poisoning**: Write `weightLogs/{id}` with 500-char ID or 5000-char `note`. -> Expect `PERMISSION_DENIED`.
