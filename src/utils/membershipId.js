// Membership Name & Automatic ID Formatting Utilities
// Format: UASC-[INITIALS]-[PHONE LAST 3 DIGITS]-M[SERIAL NUMBER]
// Example: Rafi Aliyar (phone ...301, serial 1) -> UASC-RA-301-M001

export const MEMBERSHIP_TYPES = ['1 Year Membership'];

/**
 * Normalizes whitespace and builds fullName from structured name fields or fallback fullName.
 */
export function buildFullName({
  firstName = '',
  middleName = '',
  lastName = '',
  fullName = '',
  name = '',
} = {}) {
  const parts = [firstName, middleName, lastName]
    .map((part) => String(part || '').trim().replace(/\s+/g, ' '))
    .filter(Boolean);

  if (parts.length > 0) {
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  return String(fullName || name || '').replace(/\s+/g, ' ').trim();
}

/**
 * Splits a single full name string into { firstName, middleName, lastName } for pre-filling forms.
 */
export function splitFullName(fullName = '') {
  const words = String(fullName || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

  if (words.length === 0) {
    return { firstName: '', middleName: '', lastName: '' };
  }
  if (words.length === 1) {
    return { firstName: words[0], middleName: '', lastName: '' };
  }
  if (words.length === 2) {
    return { firstName: words[0], middleName: '', lastName: words[1] };
  }
  return {
    firstName: words[0],
    middleName: words.slice(1, -1).join(' '),
    lastName: words[words.length - 1],
  };
}

/**
 * Extracts uppercase initials from the first two words of a full name.
 * Ignores extra spaces and validates that at least two valid name words exist.
 */
export function extractNameInitials(fullName) {
  const cleaned = String(fullName || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    throw new Error('Member name is required to generate a Membership ID.');
  }

  const words = cleaned
    .split(' ')
    .map((word) => word.replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, ''))
    .filter((word) => /^[a-zA-Z]/.test(word));

  if (words.length < 2) {
    throw new Error(
      'Both first and last name (at least two valid name words) are required to generate a Membership ID.'
    );
  }

  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/**
 * Extracts the last 3 digits from a phone number.
 */
export function extractPhoneLast3(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 3) {
    throw new Error('A valid phone number (at least 3 digits) is required to generate a Membership ID.');
  }
  return digits.slice(-3);
}

/**
 * Generates an official Membership ID:
 * UASC-[INITIALS]-[PHONE LAST 3 DIGITS]-M[SERIAL NUMBER padded to 3 digits]
 */
export function formatMembershipId({ fullName, phone, serial }) {
  const initials = extractNameInitials(fullName);
  const phone3 = extractPhoneLast3(phone);
  const serialNum = Number(serial);

  if (!Number.isInteger(serialNum) || serialNum < 1) {
    throw new Error('Invalid membership serial number.');
  }

  const paddedSerial = String(serialNum).padStart(3, '0');
  return `UASC-${initials}-${phone3}-M${paddedSerial}`;
}

/** "YYYY-MM-DD" (or ISO) -> "YYYY-MM-DD" in UTC, '' when invalid */
export function toDateInputValue(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

/** Years covered by a membership type, e.g. "1 Year Membership" -> 1 (defaults to 1) */
export function membershipTypeYears(type) {
  const n = parseInt(String(type || '').match(/\d+/)?.[0], 10);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

/** Expiry ISO string = start date + membership term. Returns '' for an invalid start date. */
export function calculateMembershipExpiry(startDate, type) {
  const ymd = toDateInputValue(startDate);
  if (!ymd) return '';
  const d = new Date(`${ymd}T00:00:00.000Z`);
  d.setUTCFullYear(d.getUTCFullYear() + membershipTypeYears(type));
  return d.toISOString();
}

/** 'upcoming' (not started yet) | 'active' | 'expired' */
export function getMembershipState(member, now = new Date()) {
  if (member?.expiryDate && new Date(member.expiryDate) < now) return 'expired';
  if (member?.joiningDate && new Date(member.joiningDate) > now) return 'upcoming';
  return 'active';
}

/** Membership IDs: letters, digits, dashes, slashes; 3-40 chars. Returns the normalised ID or throws. */
export function normalizeMembershipId(value) {
  const id = String(value || '').trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9\-/]{2,39}$/.test(id)) {
    throw new Error('Membership ID must be 3-40 characters: letters, numbers, "-" or "/" only.');
  }
  return id;
}
