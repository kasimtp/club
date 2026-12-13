// Membership Service — Firestore `members` + `counters/membershipCounter`
//
// Membership ID Format: UASC-[INITIALS]-[PHONE LAST 3 DIGITS]-M[SERIAL NUMBER]
// Serial numbers are reserved atomically via Firestore transactions on `counters/membershipCounter`
// and are NEVER regenerated when editing member details.

import { auth, db } from '../config/firebase';
import { doc, runTransaction } from 'firebase/firestore';
import { store, useCloud, serverTimestamp } from './store';
import {
  buildFullName,
  splitFullName,
  extractNameInitials,
  extractPhoneLast3,
  formatMembershipId,
  calculateMembershipExpiry,
  getMembershipState,
  normalizeMembershipId,
  toDateInputValue,
} from '../utils/membershipId';

export { buildFullName, splitFullName, extractNameInitials, extractPhoneLast3, formatMembershipId };

const MEMBERS = 'members';
const USERS = 'users';
const COUNTER_DOC = ['counters', 'membershipCounter'];
const LOCAL_COUNTER_KEY = 'universal_club_member_counter';

const DEFAULT_PHOTO = '';

export function calculateOneYearExpiry(baseDate = new Date()) {
  const date = new Date(baseDate);
  date.setFullYear(date.getFullYear() + 1);
  return date.toISOString();
}

const norm = (s) => String(s || '').toLowerCase().trim();
const digits = (s) => String(s || '').replace(/\D/g, '');

function nextLocalSerial() {
  const existing = store.list ? null : null; // localStorage synchronous counter
  void existing;
  const n = Number(localStorage.getItem(LOCAL_COUNTER_KEY) || 0) + 1;
  localStorage.setItem(LOCAL_COUNTER_KEY, String(n));
  return n;
}

/** Mirrors membership state onto the linked user's profile (users/{uid}) */
async function syncLinkedUser(userId, patch) {
  if (!userId) return;
  try {
    await store.set(USERS, userId, { ...patch, updatedAt: new Date().toISOString() }, { merge: true });
  } catch (err) {
    console.warn('Could not update linked user profile:', err.message);
  }
}

const isApplication = (m) => m.status === 'pending' || m.status === 'rejected' || m.source === 'new_application';
const isMemberRecord = (m) => m.status === 'approved' || m.status === 'expired';

/** Best-effort audit trail in `activityLogs` (never blocks the main change) */
async function logActivity(entry) {
  try {
    const id = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await store.set('activityLogs', id, { ...entry, at: new Date().toISOString() });
  } catch (err) {
    console.warn('Could not write activity log:', err.message);
  }
}

export const memberService = {
  /** Every document in `members` (applications and members) - admin only */
  getAll: () => store.list(MEMBERS),

  /** Approved / expired members - admin only */
  getMembers: async () => (await store.list(MEMBERS)).filter(isMemberRecord),

  /** Applications (pending, rejected, and approved ones) - admin only */
  getRequests: async () =>
    (await store.list(MEMBERS))
      .filter(isApplication)
      .sort((a, b) => String(b.appliedAt || '').localeCompare(String(a.appliedAt || ''))),

  /**
   * Public "verify a member" lookup by exact membership ID (UASC-... / CLUB-...), email, or phone.
   * Queries only the matching document instead of downloading the whole member list.
   */
  lookup: async (rawQuery) => {
    const q = String(rawQuery || '').trim();
    if (!q) return null;
    const attempts = /^(uasc|club)-/i.test(q)
      ? [['membershipId', q.toUpperCase()], ['membershipNumber', q.toUpperCase()]]
      : q.includes('@')
        ? [['email', q.toLowerCase()]]
        : [['phone', digits(q)], ['mobile', digits(q)]];
    for (const [field, value] of attempts) {
      const hit = (await store.findBy(MEMBERS, field, value)).find(isMemberRecord);
      if (hit) return hit;
    }
    return null;
  },

  /**
   * Submit an official membership application.
   * STRICT: Requires an authenticated Google user (`currentUser.uid` and `currentUser.email`).
   * Never scans the entire members collection.
   */
  submitApplication: async (formData, currentUser) => {
    const fbUser = useCloud ? auth?.currentUser : null;
    if (useCloud && !fbUser?.uid) {
      throw new Error('Your Google sign-in session is not active. Please sign in with Google again and retry.');
    }
    if (!useCloud && (!currentUser || !currentUser.uid)) {
      throw new Error('Please sign in with Google before submitting a membership application.');
    }

    const userId = useCloud ? fbUser.uid : currentUser.uid;
    const docId = `mem_${userId}`;
    const normalizedEmail = ((useCloud ? fbUser.email : currentUser.email) || formData.email || '')
      .toLowerCase()
      .trim();

    if (!normalizedEmail) {
      throw new Error('A valid email address is required from your authenticated Google account.');
    }

    const firstName = String(formData.firstName || '').trim();
    const middleName = String(formData.middleName || '').trim();
    const lastName = String(formData.lastName || '').trim();
    const fullName = buildFullName({
      firstName,
      middleName,
      lastName,
      fullName: formData.fullName,
      name: formData.name,
    });
    const phone = digits(formData.phone || formData.mobile);

    // Validate name, phone, and DOB upfront so ID generation on approval will always succeed cleanly
    extractNameInitials(fullName);
    extractPhoneLast3(phone);
    if (!String(formData.dateOfBirth || formData.dob || '').trim()) {
      throw new Error('Please select your date of birth.');
    }

    // Targeted check: ensure user doesn't already have an active/pending application
    const existing = await store.get(MEMBERS, docId);
    if (existing) {
      if (existing.status === 'pending') {
        throw new Error('You already have a membership application pending review by the club committee.');
      }
      if (existing.status === 'approved') {
        throw new Error('You already have an active official Universal Club membership.');
      }
    }

    const nowIso = new Date().toISOString();
    const photo = formData.photoURL || formData.profilePhoto || fbUser?.photoURL || currentUser?.photoURL || DEFAULT_PHOTO;
    const membershipType = String(formData.membershipType || '1 Year Membership').trim() || '1 Year Membership';

    const application = {
      id: docId,
      documentId: docId,
      userId,
      firstName,
      middleName,
      lastName,
      fullName,
      name: fullName,
      email: normalizedEmail,
      phone,
      mobile: phone,
      dateOfBirth: String(formData.dateOfBirth || formData.dob || '').trim(),
      gender: formData.gender || 'Male',
      bloodGroup: formData.bloodGroup || '',
      address: (formData.address || '').trim(),
      photoURL: photo,
      profilePhoto: photo,
      authProvider: 'google',
      source: 'new_application',
      status: 'pending',
      membershipId: null,
      membershipNumber: null,
      memberSerial: null,
      membershipType,
      appliedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
      appliedAtServer: serverTimestamp(),
      createdAtServer: serverTimestamp(),
    };

    await store.set(MEMBERS, docId, application);

    // Verify persistence on the database before confirming success
    const verified = await store.get(MEMBERS, docId);
    if (!verified || verified.status !== 'pending') {
      throw new Error('Could not verify saved application in the database. Please try again.');
    }

    await syncLinkedUser(userId, {
      membershipStatus: 'pending',
      firstName,
      middleName,
      lastName,
      fullName,
      name: fullName,
      phone,
      mobile: phone,
    });
    return verified;
  },

  /**
   * Approve a pending application inside an atomic Firestore transaction.
   * Reserves the next unique serial from `counters/membershipCounter`, generates
   * `UASC-[INITIALS]-[PHONE3]-M[SERIAL]` ONLY if the member does not already have one,
   * sets 1-year expiry, and updates both `members/{id}` and `users/{userId}`.
   */
  approveApplication: async (memberDocId, adminName = 'Administrator') => {
    let result;

    if (useCloud) {
      const memberRef = doc(db, MEMBERS, memberDocId);
      const counterRef = doc(db, ...COUNTER_DOC);

      result = await runTransaction(db, async (tx) => {
        const [memberSnap, counterSnap] = await Promise.all([
          tx.get(memberRef),
          tx.get(counterRef),
        ]);

        if (!memberSnap.exists()) throw new Error('Application not found.');
        const application = { ...memberSnap.data(), id: memberSnap.id };

        // Never regenerate an already-assigned Membership ID (guards against concurrent clicks)
        if (application.membershipId) {
          if (application.status === 'approved') return application;
          const now = new Date();
          const patch = {
            status: 'approved',
            joiningDate: application.joiningDate || now.toISOString(),
            expiryDate: application.expiryDate || calculateOneYearExpiry(now),
            approvedAt: now.toISOString(),
            approvedBy: adminName,
            rejectedAt: null,
            updatedAt: now.toISOString(),
            updatedAtServer: serverTimestamp(),
          };
          tx.update(memberRef, patch);
          return { ...application, ...patch };
        }

        const fullName = buildFullName(application);
        const phone = digits(application.phone || application.mobile);
        const nextSerial = (counterSnap.exists() ? Number(counterSnap.data().currentNumber) || 0 : 0) + 1;
        const membershipId = formatMembershipId({ fullName, phone, serial: nextSerial });

        const now = new Date();
        const patch = {
          status: 'approved',
          fullName,
          name: fullName,
          membershipId,
          membershipNumber: membershipId,
          memberSerial: nextSerial,
          membershipType: application.membershipType || '1 Year Membership',
          joiningDate: now.toISOString(),
          expiryDate: calculateOneYearExpiry(now),
          approvedAt: now.toISOString(),
          approvedBy: adminName,
          rejectedAt: null,
          updatedAt: now.toISOString(),
          updatedAtServer: serverTimestamp(),
        };

        tx.set(counterRef, { currentNumber: nextSerial }, { merge: true });
        tx.update(memberRef, patch);
        return { ...application, ...patch };
      });
    } else {
      const application = await store.get(MEMBERS, memberDocId);
      if (!application) throw new Error('Application not found.');

      const now = new Date();
      let membershipId = application.membershipId;
      let memberSerial = application.memberSerial ?? null;
      const fullName = buildFullName(application);

      if (!membershipId) {
        const phone = digits(application.phone || application.mobile);
        memberSerial = nextLocalSerial();
        membershipId = formatMembershipId({ fullName, phone, serial: memberSerial });
      }

      const patch = {
        status: 'approved',
        fullName,
        name: fullName,
        membershipId,
        membershipNumber: membershipId,
        memberSerial,
        membershipType: application.membershipType || '1 Year Membership',
        joiningDate: application.joiningDate || now.toISOString(),
        expiryDate: application.expiryDate || calculateOneYearExpiry(now),
        approvedAt: now.toISOString(),
        approvedBy: adminName,
        rejectedAt: null,
        updatedAt: now.toISOString(),
      };

      await store.update(MEMBERS, memberDocId, patch);
      result = { ...application, ...patch };
    }

    if (result.userId) {
      await syncLinkedUser(result.userId, {
        membershipStatus: 'approved',
        membershipId: result.membershipId,
        memberSerial: result.memberSerial ?? null,
      });
    }

    return result;
  },

  /**
   * Reject an application.
   * Updates application status to 'rejected' in both `members` and `users/{userId}`.
   */
  rejectApplication: async (memberDocId, adminName = 'Administrator') => {
    const application = await store.get(MEMBERS, memberDocId);
    if (!application) throw new Error('Application not found.');

    const nowIso = new Date().toISOString();
    const patch = { status: 'rejected', rejectedAt: nowIso, rejectedBy: adminName, updatedAt: nowIso };
    await store.update(MEMBERS, memberDocId, patch);
    if (application.userId) {
      await syncLinkedUser(application.userId, { membershipStatus: 'rejected' });
    }
    return { ...application, ...patch };
  },

  /**
   * Extend membership validity by 1 full year without modifying Membership ID or serial.
   */
  renewMember: async (memberDocId) => {
    const member = await store.get(MEMBERS, memberDocId);
    if (!member) throw new Error('Member record not found.');

    const now = new Date();
    const currentExpiry = member.expiryDate ? new Date(member.expiryDate) : now;
    const expiryDate = calculateOneYearExpiry(currentExpiry > now ? currentExpiry : now);
    const patch = { expiryDate, status: 'approved', renewedAt: now.toISOString(), updatedAt: now.toISOString() };

    await store.update(MEMBERS, memberDocId, patch);
    if (member.userId) {
      await syncLinkedUser(member.userId, {
        membershipStatus: 'approved',
        membershipId: member.membershipId || null,
      });
    }
    return { ...member, ...patch };
  },

  /**
   * Create a new approved member record (Admin manual / offline entry).
   * Atomically generates `UASC-[INITIALS]-[PHONE3]-M[SERIAL]` unless an explicit legacy ID is given.
   */
  addExistingMember: async (formData, adminName = 'Administrator') => {
    const firstName = String(formData.firstName || '').trim();
    const middleName = String(formData.middleName || '').trim();
    const lastName = String(formData.lastName || '').trim();
    const fullName = buildFullName({
      firstName,
      middleName,
      lastName,
      fullName: formData.fullName,
      name: formData.name,
    });
    const phone = digits(formData.phone || formData.mobile);
    const requestedId = (formData.membershipNumber || formData.membershipId || '').trim().toUpperCase();
    const membershipType = String(formData.membershipType || '1 Year Membership').trim() || '1 Year Membership';

    if (!requestedId) {
      extractNameInitials(fullName);
      extractPhoneLast3(phone);
    } else {
      const all = await store.list(MEMBERS);
      if (all.some((m) => norm(m.membershipId) === norm(requestedId))) {
        throw new Error(`Membership ID ${requestedId} is already in use.`);
      }
    }

    const joiningDate = formData.joiningDate ? new Date(formData.joiningDate).toISOString() : new Date().toISOString();
    const nowIso = new Date().toISOString();
    const photo = formData.photoURL || formData.profilePhoto || DEFAULT_PHOTO;

    const baseDoc = {
      userId: null,
      firstName,
      middleName,
      lastName,
      fullName,
      name: fullName,
      email: (formData.email || '').toLowerCase().trim(),
      phone,
      mobile: phone,
      dateOfBirth: formData.dateOfBirth || '',
      gender: formData.gender || 'Male',
      bloodGroup: formData.bloodGroup || '',
      address: (formData.address || '').trim(),
      photoURL: photo,
      profilePhoto: photo,
      authProvider: 'manual',
      source: 'old_record',
      status: 'approved',
      membershipType,
      joiningDate,
      expiryDate: calculateOneYearExpiry(new Date(joiningDate)),
      approvedAt: nowIso,
      approvedBy: adminName,
      appliedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdAtServer: serverTimestamp(),
      updatedAtServer: serverTimestamp(),
    };

    if (useCloud && !requestedId) {
      const counterRef = doc(db, ...COUNTER_DOC);

      return runTransaction(db, async (tx) => {
        const counterSnap = await tx.get(counterRef);
        const nextSerial = (counterSnap.exists() ? Number(counterSnap.data().currentNumber) || 0 : 0) + 1;
        const membershipId = formatMembershipId({ fullName, phone, serial: nextSerial });
        const id = `mem_offline_${phone || 'manual'}_${Date.now()}_${nextSerial}`;
        const memberRef = doc(db, MEMBERS, id);

        const record = {
          ...baseDoc,
          id,
          documentId: id,
          membershipId,
          membershipNumber: membershipId,
          memberSerial: nextSerial,
        };

        tx.set(counterRef, { currentNumber: nextSerial }, { merge: true });
        tx.set(memberRef, record);
        return record;
      });
    }

    let membershipId = requestedId;
    let memberSerial = null;
    if (!membershipId) {
      memberSerial = nextLocalSerial();
      membershipId = formatMembershipId({ fullName, phone, serial: memberSerial });
    }

    const id = `mem_offline_${phone || 'manual'}_${Date.now()}_${memberSerial || 'legacy'}`;
    return store.set(MEMBERS, id, {
      ...baseDoc,
      id,
      documentId: id,
      membershipId,
      membershipNumber: membershipId,
      memberSerial,
    });
  },

  /**
   * Edit an existing member's details.
   * The Membership ID is never regenerated automatically (name / phone changes leave it alone).
   * An admin may set it explicitly via `formData.membershipId`; it is validated and must be unique.
   * `formData.joiningDate` (membership start) recalculates the expiry date from the membership type.
   */
  updateMember: async (memberDocId, formData, adminName = 'Administrator') => {
    const existing = await store.get(MEMBERS, memberDocId);
    if (!existing) throw new Error('Member record not found.');

    const firstName =
      formData.firstName !== undefined ? String(formData.firstName).trim() : (existing.firstName || '');
    const middleName =
      formData.middleName !== undefined ? String(formData.middleName).trim() : (existing.middleName || '');
    const lastName =
      formData.lastName !== undefined ? String(formData.lastName).trim() : (existing.lastName || '');

    const fullName = buildFullName({
      firstName,
      middleName,
      lastName,
      fullName: formData.fullName ?? existing.fullName,
      name: formData.name ?? existing.name,
    });

    if (!fullName) {
      throw new Error('Member name cannot be empty.');
    }

    const phone =
      formData.phone !== undefined || formData.mobile !== undefined
        ? digits(formData.phone ?? formData.mobile)
        : (existing.phone || existing.mobile || '');

    const nowIso = new Date().toISOString();
    const photo = formData.photoURL ?? formData.profilePhoto ?? existing.photoURL ?? existing.profilePhoto ?? '';

    // --- Membership ID (explicit admin edit only) ---
    let membershipId = existing.membershipId ?? null;
    const idChanged =
      formData.membershipId !== undefined &&
      String(formData.membershipId).trim() !== '' &&
      String(formData.membershipId).trim().toUpperCase() !== String(existing.membershipId || '').toUpperCase();
    if (idChanged) {
      membershipId = normalizeMembershipId(formData.membershipId);
      const all = await store.list(MEMBERS);
      const clash = all.find(
        (m) => m.id !== memberDocId && (norm(m.membershipId) === norm(membershipId) || norm(m.membershipNumber) === norm(membershipId))
      );
      if (clash) {
        throw new Error(`Membership ID ${membershipId} is already assigned to ${clash.fullName || clash.name || 'another member'}.`);
      }
    }

    // --- Membership type / start date / expiry ---
    const membershipType =
      formData.membershipType !== undefined
        ? String(formData.membershipType).trim() || '1 Year Membership'
        : (existing.membershipType || '1 Year Membership');
    const startInput = formData.joiningDate !== undefined ? toDateInputValue(formData.joiningDate) : toDateInputValue(existing.joiningDate);
    if (formData.joiningDate !== undefined && formData.joiningDate !== '' && !startInput) {
      throw new Error('Membership start date is not a valid date.');
    }
    const startChanged = Boolean(startInput) && startInput !== toDateInputValue(existing.joiningDate);
    const typeChanged = membershipType !== (existing.membershipType || '1 Year Membership');
    const joiningDate = startChanged ? new Date(`${startInput}T00:00:00.000Z`).toISOString() : (existing.joiningDate || null);
    // Only recalculate when start/type changed, so renewals (extended expiry) survive unrelated edits
    const expiryDate =
      (startChanged || typeChanged) && startInput
        ? calculateMembershipExpiry(startInput, membershipType)
        : (existing.expiryDate || null);

    const patch = {
      firstName,
      middleName,
      lastName,
      fullName,
      name: fullName,
      email: formData.email !== undefined ? String(formData.email).toLowerCase().trim() : (existing.email || ''),
      phone,
      mobile: phone,
      dateOfBirth: formData.dateOfBirth !== undefined ? formData.dateOfBirth : (existing.dateOfBirth || ''),
      gender: formData.gender !== undefined ? formData.gender : (existing.gender || 'Male'),
      bloodGroup: formData.bloodGroup !== undefined ? formData.bloodGroup : (existing.bloodGroup || ''),
      address: formData.address !== undefined ? String(formData.address).trim() : (existing.address || ''),
      membershipType,
      photoURL: photo,
      profilePhoto: photo,
      // ID / serial: preserved unless the admin explicitly changed the ID above
      membershipId,
      membershipNumber: idChanged ? membershipId : (existing.membershipNumber ?? existing.membershipId ?? null),
      memberSerial: existing.memberSerial ?? null,
      joiningDate,
      expiryDate,
      updatedAt: nowIso,
    };

    await store.update(MEMBERS, memberDocId, patch);

    if (idChanged || startChanged || typeChanged) {
      await logActivity({
        type: 'member_updated',
        memberDocId,
        memberName: fullName,
        admin: adminName,
        changes: {
          ...(idChanged ? { membershipId: { from: existing.membershipId || null, to: membershipId } } : {}),
          ...(startChanged ? { joiningDate: { from: existing.joiningDate || null, to: joiningDate } } : {}),
          ...((startChanged || typeChanged) ? { expiryDate: { from: existing.expiryDate || null, to: expiryDate } } : {}),
          ...(typeChanged ? { membershipType: { from: existing.membershipType || null, to: membershipType } } : {}),
        },
      });
    }

    if (existing.userId) {
      await syncLinkedUser(existing.userId, {
        firstName,
        middleName,
        lastName,
        fullName,
        name: fullName,
        phone,
        mobile: phone,
        bloodGroup: patch.bloodGroup,
        address: patch.address,
        profilePhoto: photo,
        photoURL: photo,
        membershipId,
        membershipStatus: getMembershipState({ ...existing, ...patch }) === 'expired' ? 'expired' : 'approved',
      });
    }

    return { ...existing, ...patch };
  },

  linkMemberToUser: async (memberDocId, targetUser) => {
    const member = await store.get(MEMBERS, memberDocId);
    if (!member) throw new Error('Member not found.');
    const nowIso = new Date().toISOString();
    await store.update(MEMBERS, memberDocId, { userId: targetUser.uid, linkedAt: nowIso, updatedAt: nowIso });
    await syncLinkedUser(targetUser.uid, { membershipStatus: member.status, membershipId: member.membershipId || null });
    return { ...member, userId: targetUser.uid, linkedAt: nowIso };
  },

  unlinkMember: async (memberDocId) => {
    const member = await store.get(MEMBERS, memberDocId);
    if (!member) throw new Error('Member not found.');
    await store.update(MEMBERS, memberDocId, { userId: null, linkedAt: null, updatedAt: new Date().toISOString() });
    if (member.userId) {
      await syncLinkedUser(member.userId, { membershipStatus: 'not_applied', membershipId: null });
    }
    return { ...member, userId: null, linkedAt: null };
  },
};
