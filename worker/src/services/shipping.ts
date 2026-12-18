/**
 * Shipping fee from the ViettelPost price table the shop provided (unchanged from src/lib/viettelpost.ts).
 * Province names come from provinces.open-api.vn and are cached per isolate.
 */
import type { Env } from '../env';

type Scope = 'NOI_CUM' | 'LIEN_CUM' | 'NOI_MIEN' | 'LIEN_MIEN' | 'LIEN_MIEN_DAC_BIET';

const BRACKETS: { max: number; price: Record<Scope, number> }[] = [
  { max: 250, price: { NOI_CUM: 17000, LIEN_CUM: 30000, NOI_MIEN: 30000, LIEN_MIEN: 35000, LIEN_MIEN_DAC_BIET: 33000 } },
  { max: 500, price: { NOI_CUM: 17000, LIEN_CUM: 31000, NOI_MIEN: 31000, LIEN_MIEN: 38000, LIEN_MIEN_DAC_BIET: 37000 } },
  { max: 1000, price: { NOI_CUM: 21000, LIEN_CUM: 43000, NOI_MIEN: 43000, LIEN_MIEN: 56000, LIEN_MIEN_DAC_BIET: 53000 } },
  { max: 1500, price: { NOI_CUM: 25000, LIEN_CUM: 52000, NOI_MIEN: 52000, LIEN_MIEN: 72000, LIEN_MIEN_DAC_BIET: 68000 } },
  { max: 2000, price: { NOI_CUM: 27000, LIEN_CUM: 64000, NOI_MIEN: 64000, LIEN_MIEN: 87000, LIEN_MIEN_DAC_BIET: 83000 } },
];
const EXTRA_PER_500: Record<Scope, number> = { NOI_CUM: 2500, LIEN_CUM: 5000, NOI_MIEN: 5000, LIEN_MIEN: 12500, LIEN_MIEN_DAC_BIET: 12000 };

export function feeByBracket(scope: Scope, weightGram: number): number {
  const w = Math.max(0, weightGram || 0);
  for (const b of BRACKETS) if (w <= b.max) return b.price[scope];
  return BRACKETS[BRACKETS.length - 1].price[scope] + Math.ceil((w - 2000) / 500) * EXTRA_PER_500[scope];
}

export const normVN = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

const set = (xs: string[]) => new Set(xs.map(normVN));
const NORTH = set(['ha noi', 'cao bang', 'dien bien', 'ha tinh', 'lai chau', 'lang son', 'nghe an', 'quang ninh', 'son la', 'thanh hoa', 'bac ninh', 'hai phong', 'hung yen', 'lao cai', 'thai nguyen', 'tuyen quang', 'ninh binh', 'phu tho']);
const CENTRAL = set(['da nang', 'hue', 'thua thien hue', 'gia lai', 'khanh hoa', 'quang ngai', 'quang tri']);
const SOUTH = set(['ho chi minh', 'tp ho chi minh', 'hcm', 'an giang', 'ca mau', 'dak lak', 'dac lak', 'dong nai', 'dong thap', 'tay ninh', 'can tho', 'lam dong', 'vinh long']);
const SPECIAL = set(['ha noi', 'ho chi minh', 'da nang']);

/** Strips administrative prefixes ("Thành phố", "Tỉnh") so names match the region lists. */
const bareName = (name: string): string => normVN(name).replace(/^(thanh pho|tinh|tp)\s+/, '');

function region(name: string): 'NORTH' | 'CENTRAL' | 'SOUTH' | 'UNKNOWN' {
  const n = bareName(name);
  if (NORTH.has(n)) return 'NORTH';
  if (CENTRAL.has(n)) return 'CENTRAL';
  if (SOUTH.has(n)) return 'SOUTH';
  return 'UNKNOWN';
}

const nameCache = new Map<number, string>();
export type ProvinceLookup = (code: number) => Promise<string>;
const liveLookup: ProvinceLookup = async (code) => {
  if (!code) return '';
  const hit = nameCache.get(code);
  if (hit) return hit;
  try {
    const res = await fetch(`https://provinces.open-api.vn/api/p/${code}`, { cf: { cacheTtl: 86400, cacheEverything: true } } as RequestInit);
    if (!res.ok) return '';
    const name = String(((await res.json()) as { name?: string }).name ?? '').trim();
    if (name) nameCache.set(code, name);
    return name;
  } catch {
    return '';
  }
};
let lookupOverride: ProvinceLookup | null = null;
export const setProvinceLookupForTests = (f: ProvinceLookup | null): void => {
  lookupOverride = f;
};

export async function detectScope(sender: number, receiver: number): Promise<Scope> {
  // No "cluster" data: same province is charged as LIEN_CUM (safe, never undercharges) – as before.
  if (sender && receiver && sender === receiver) return 'LIEN_CUM';
  const lookup = lookupOverride ?? liveLookup;
  const sN = bareName(await lookup(sender));
  const rN = bareName(await lookup(receiver));
  if (SPECIAL.has(sN) && SPECIAL.has(rN) && sN !== rN) return 'LIEN_MIEN_DAC_BIET';
  const sR = sN ? region(sN) : 'UNKNOWN';
  const rR = rN ? region(rN) : 'UNKNOWN';
  if (sR !== 'UNKNOWN' && sR === rR) return 'NOI_MIEN';
  return 'LIEN_MIEN';
}

/** Fallback when the shop province is not configured: 25.000đ + 5.000đ per 500 g above 1 kg. */
export const estimateFee = (weightGram: number): number => 25000 + Math.ceil(Math.max(0, weightGram - 1000) / 500) * 5000;

export async function shippingFee(env: Env, receiverProvinceCode: number, weightGram: number): Promise<number> {
  const sender = Number(env.SHOP_PROVINCE_CODE || 0);
  if (!sender || !receiverProvinceCode) return estimateFee(weightGram);
  return feeByBracket(await detectScope(sender, receiverProvinceCode), weightGram);
}
