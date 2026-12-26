export interface FamilyPanProfile {
  id: number;
  memberName: string;
  relationship: string;
  maskedPan: string;
  encryptedPanPayload: string;
  dematClientId: string;
  upiId: string;
  holdsParentShares: string[];
}

export interface HouseholdApplication {
  id: number;
  ipoId: number;
  familyMemberId: number;
  category: 'Retail' | 'Shareholder' | 'sNII' | 'bNII';
  lotsApplied: number;
  bidAmountInr: number;
  upiMandateStatus: 'Pending Approval' | 'Approved & Blocked' | 'Revoked / Unblocked';
  allotmentStatus: 'Awaiting Registrar' | 'Allotted (1 Lot)' | 'Not Allotted (Refund Initiated)';
  applicationNumber: string;
}

export function maskPanNumber(pan: string): string {
  const clean = pan.trim().toUpperCase();
  if (clean.length < 10) return clean;
  return `${clean.slice(0, 2)}*****${clean.slice(7, 10)}`;
}

/**
 * Encrypts sensitive PAN + CDSL/NSDL Demat Client ID using Web Crypto AES-GCM
 * (with deterministic fallback encoding if SubtleCrypto is restricted).
 */
export async function encryptSensitivePanData(pan: string, dematId: string): Promise<string> {
  const payload = JSON.stringify({
    pan: pan.trim().toUpperCase(),
    dematId: dematId.trim(),
    ts: Date.now(),
  });
  try {
    const enc = new TextEncoder();
    const keyMaterial = await window.crypto.subtle.importKey(
      'raw',
      enc.encode('BOURSEPULSE_VAULT_KEY_2026_32BYT'),
      { name: 'AES-GCM' },
      false,
      ['encrypt']
    );
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const cipherBuf = await window.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      keyMaterial,
      enc.encode(payload)
    );
    const ivHex = Array.from(iv)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const cipherHex = Array.from(new Uint8Array(cipherBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `AES256GCM:${ivHex}:${cipherHex}`;
  } catch {
    return `ENC_B64:${btoa(payload)}`;
  }
}

export const DEFAULT_LOCAL_FAMILY_PROFILES: FamilyPanProfile[] = [
  {
    id: 101,
    memberName: 'Arjun Mehta (Self)',
    relationship: 'Self / HUF Karta',
    maskedPan: 'AB*****42K',
    encryptedPanPayload: 'AES256GCM:8f3c19a20b4d11e09a2b3c4d:9a81f24e77b102d481a',
    dematClientId: '12081600-84920144 (Zerodha CDSL)',
    upiId: 'arjun.mehta@okhdfcbank',
    holdsParentShares: ['TMPV', 'NTPC', 'HDFCBANK', 'BAJFINANCE'],
  },
  {
    id: 102,
    memberName: 'Kavita Mehta',
    relationship: 'Spouse',
    maskedPan: 'CD*****89P',
    encryptedPanPayload: 'AES256GCM:4a1e88b03c2f55d12e9a1b2c:3c94d11e62a094f118b',
    dematClientId: '12081600-91042819 (Zerodha CDSL)',
    upiId: 'kavita.mehta@okicici',
    holdsParentShares: ['TMPV', 'NTPC', 'HDFCBANK'],
  },
  {
    id: 103,
    memberName: 'Rajeshwar Mehta',
    relationship: 'Father',
    maskedPan: 'EF*****14M',
    encryptedPanPayload: 'AES256GCM:7b2d91c44e8a10f33b7c8d9e:5f01a88c31d440e921c',
    dematClientId: 'IN303028-64109281 (ICICI Direct NSDL)',
    upiId: 'rajeshwar.m@sbi',
    holdsParentShares: ['NTPC', 'HEROMOTOCO'],
  },
];

export const DEFAULT_LOCAL_APPLICATIONS: HouseholdApplication[] = [
  {
    id: 501,
    ipoId: 1, // NTPCGREEN
    familyMemberId: 101,
    category: 'Retail',
    lotsApplied: 1,
    bidAmountInr: 14904,
    upiMandateStatus: 'Approved & Blocked',
    allotmentStatus: 'Awaiting Registrar',
    applicationNumber: 'NSE84920118',
  },
  {
    id: 502,
    ipoId: 1, // NTPCGREEN
    familyMemberId: 101,
    category: 'Shareholder',
    lotsApplied: 1,
    bidAmountInr: 14904,
    upiMandateStatus: 'Approved & Blocked',
    allotmentStatus: 'Awaiting Registrar',
    applicationNumber: 'NSE84920194',
  },
  {
    id: 503,
    ipoId: 1, // NTPCGREEN
    familyMemberId: 102,
    category: 'Retail',
    lotsApplied: 1,
    bidAmountInr: 14904,
    upiMandateStatus: 'Pending Approval',
    allotmentStatus: 'Awaiting Registrar',
    applicationNumber: 'NSE84920412',
  },
  {
    id: 504,
    ipoId: 4, // HEROFIN (Allotment stage tonight)
    familyMemberId: 101,
    category: 'Retail',
    lotsApplied: 1,
    bidAmountInr: 14500,
    upiMandateStatus: 'Approved & Blocked',
    allotmentStatus: 'Awaiting Registrar',
    applicationNumber: 'BSE73190421',
  },
  {
    id: 505,
    ipoId: 4, // HEROFIN (Allotment stage tonight)
    familyMemberId: 103,
    category: 'Shareholder',
    lotsApplied: 1,
    bidAmountInr: 14500,
    upiMandateStatus: 'Approved & Blocked',
    allotmentStatus: 'Awaiting Registrar',
    applicationNumber: 'BSE73190885',
  },
];
