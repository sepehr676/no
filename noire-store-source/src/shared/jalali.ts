/**
 * Utilities for Persian/Jalali calendar, Asia/Tehran timezone evaluation,
 * Toman formatting, and Persian/Arabic text normalization.
 *
 * Monetary Policy:
 * All monetary amounts across DB, API, and UI are stored and transmitted
 * strictly as integer TOMAN (تومان). Rial is never mixed or used.
 */

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toEnglishDigits(input: string): string {
  if (!input) return '';
  let result = input;
  for (let i = 0; i < 10; i++) {
    result = result.replaceAll(PERSIAN_DIGITS[i], String(i)).replaceAll(ARABIC_DIGITS[i], String(i));
  }
  return result;
}

export function toPersianDigits(input: string | number): string {
  const str = String(input);
  return str.replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

/**
 * Normalizes Arabic Yeh/Kaf to standard Persian characters and collapses extra whitespace.
 */
export function normalizePersianText(input: string): string {
  return input
    .replace(/\u064A/g, '\u06CC') // Arabic Yeh ي -> Persian ی
    .replace(/\u0643/g, '\u06A9') // Arabic Kaf ك -> Persian ک
    .replace(/\u200C+/g, '\u200C')
    .trim();
}

/**
 * Normalizes Iranian mobile numbers while preserving the leading zero (09xxxxxxxxx).
 */
export function normalizeIranMobile(input: string): string {
  let digits = toEnglishDigits(input).replace(/[\s\-()+]/g, '');
  if (digits.startsWith('0098')) {
    digits = '0' + digits.slice(4);
  } else if (digits.startsWith('98') && digits.length === 12) {
    digits = '0' + digits.slice(2);
  } else if (digits.startsWith('9') && digits.length === 10) {
    digits = '0' + digits;
  }
  return digits;
}

export function isValidIranMobile(input: string): boolean {
  const normalized = normalizeIranMobile(input);
  return /^09\d{9}$/.test(normalized);
}

/**
 * Normalizes Iranian 10-digit postal codes while preserving any leading zeros.
 */
export function normalizePostalCode(input: string): string {
  return toEnglishDigits(input).replace(/[\s\-]/g, '');
}

export function isValidPostalCode(input: string): boolean {
  const normalized = normalizePostalCode(input);
  return /^\d{10}$/.test(normalized);
}

/**
 * Formats integer Toman amounts in Persian numerals with thousand separators.
 */
export function formatToman(amount: number | null | undefined, withUnit = true): string {
  const safe = Math.max(0, Math.round(Number(amount ?? 0)));
  const formatted = new Intl.NumberFormat('fa-IR').format(safe);
  return withUnit ? `${formatted} تومان` : formatted;
}

/**
 * Formats an ISO UTC timestamp in Asia/Tehran timezone using the Jalali calendar.
 */
export function formatJalaliDate(
  utcIso: string | Date | null | undefined,
  includeTime = false
): string {
  if (!utcIso) return '—';
  const date = utcIso instanceof Date ? utcIso : new Date(utcIso);
  if (Number.isNaN(date.getTime())) return '—';

  const options: Intl.DateTimeFormatOptions = {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  };

  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', options).format(date);
}

export function formatJalaliNumeric(utcIso: string | Date | null | undefined): string {
  if (!utcIso) return '—';
  const date = utcIso instanceof Date ? utcIso : new Date(utcIso);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Pure algorithmic Jalali <-> Gregorian conversion (Borkowski / standard astronomical breaks).
 */
export function jalaliToGregorian(jy: number, jm: number, jd: number): { gy: number; gm: number; gd: number } {
  let gy: number;
  let jyAdj = jy;
  if (jyAdj > 979) {
    gy = 1600;
    jyAdj -= 979;
  } else {
    gy = 621;
  }
  let days =
    365 * jyAdj +
    Math.floor(jyAdj / 33) * 8 +
    Math.floor(((jyAdj % 33) + 3) / 4) +
    78 +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  gy += 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const salA = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0;
  for (gm = 0; gm < 13; gm++) {
    const v = salA[gm];
    if (gd <= v) break;
    gd -= v;
  }
  return { gy, gm, gd };
}

export function gregorianToJalali(gy: number, gm: number, gd: number): { jy: number; jm: number; jd: number } {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let jy = gy <= 1600 ? 0 : 979;
  let gyAdj = gy <= 1600 ? gy - 621 : gy - 1600;
  const gy2 = gm > 2 ? gyAdj + 1 : gyAdj;
  let days =
    365 * gyAdj +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) -
    80 +
    gd +
    gdm[gm - 1];
  jy += 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return { jy, jm, jd };
}

/**
 * Converts a Jalali YYYY-MM-DD string in Asia/Tehran (+03:30) to an ISO UTC timestamp.
 * endOfDay = true sets 23:59:59.999 Tehran time; false sets 00:00:00.000 Tehran time.
 */
export function jalaliDateStringToTehranUtcIso(jalaliDateStr: string, endOfDay = false): string | null {
  const cleaned = toEnglishDigits(jalaliDateStr).trim();
  const match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(cleaned);
  if (!match) return null;
  const jy = Number(match[1]);
  const jm = Number(match[2]);
  const jd = Number(match[3]);
  if (jm < 1 || jm > 12 || jd < 1 || jd > 31) return null;

  const { gy, gm, gd } = jalaliToGregorian(jy, jm, jd);
  const pad = (n: number) => String(n).padStart(2, '0');
  const timePart = endOfDay ? '23:59:59.999' : '00:00:00.000';
  // Iran standard timezone is UTC+03:30 year-round since 2022/2023 DST abolition.
  const isoWithOffset = `${gy}-${pad(gm)}-${pad(gd)}T${timePart}+03:30`;
  const parsed = new Date(isoWithOffset);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

/**
 * Converts a UTC ISO date string into Jalali YYYY-MM-DD in Asia/Tehran for Persian date inputs.
 */
export function utcIsoToJalaliInputString(utcIso: string | null | undefined): string {
  if (!utcIso) return '';
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) return '';
  // Shift to Asia/Tehran (+03:30 = 210 minutes)
  const tehranMs = date.getTime() + 210 * 60 * 1000;
  const tehran = new Date(tehranMs);
  const { jy, jm, jd } = gregorianToJalali(
    tehran.getUTCFullYear(),
    tehran.getUTCMonth() + 1,
    tehran.getUTCDate()
  );
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${jy}-${pad(jm)}-${pad(jd)}`;
}

/**
 * Checks whether current UTC time falls inside a [startsAt, endsAt] UTC ISO window.
 */
export function isNowWithinSchedule(startsAt: string, endsAt: string, now = new Date()): boolean {
  const startMs = Date.parse(startsAt);
  const endMs = Date.parse(endsAt);
  const nowMs = now.getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return false;
  return nowMs >= startMs && nowMs <= endMs;
}
