// Membership Name & Automatic ID Formatting Utilities
// Format: UASC-[INITIALS]-[PHONE LAST 3 DIGITS]-M[SERIAL NUMBER]
// Example: Rafi Aliyar (phone ...301, serial 1) -> UASC-RA-301-M001

export const MEMBERSHIP_TYPES = ['Member', '1 Year Membership', 'Life Member', 'Student / Youth'];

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
