import { afterEach, describe, expect, it } from 'vitest';
import { extractAmount } from '../../src/services/gmail';
import { detectScope, estimateFee, feeByBracket, normVN, setProvinceLookupForTests } from '../../src/services/shipping';
import { getLineTotal, getUnitPrice } from '../../../src/lib/pricing';
import { roundToThousand } from '../../../src/lib/money';

describe('extractAmount (Timo email parsing)', () => {
  it('prefers the "vừa tăng" credit over balance and other amounts', () => {
    expect(extractAmount('Tài khoản vừa tăng 66.000 VND. Số dư hiện tại: 1.234.000 VND')).toBe(66000);
  });
  it('accepts "tăng X VND" with commas', () => {
    expect(extractAmount('TK 0123 tăng 1,250,000 VND lúc 10:00')).toBe(1250000);
  });
  it('falls back to the balance line', () => {
    expect(extractAmount('Số dư hiện tại: 500.000 VND')).toBe(500000);
  });
  it('takes the largest standalone amount as the last resort', () => {
    expect(extractAmount('Phí 1.000 VND, giao dịch 220.000 ₫')).toBe(220000);
  });
  it('returns undefined when no amount is present', () => {
    expect(extractAmount('HIIMI123456 không có số tiền')).toBeUndefined();
  });
});

describe('feeByBracket (ViettelPost table)', () => {
  it.each([
    ['NOI_CUM', 0, 17000], ['NOI_CUM', 250, 17000], ['LIEN_CUM', 251, 31000], ['NOI_MIEN', 500, 31000],
    ['NOI_MIEN', 501, 43000], ['LIEN_MIEN', 1000, 56000], ['LIEN_MIEN_DAC_BIET', 1500, 68000], ['LIEN_MIEN', 2000, 87000],
  ] as const)('%s %ig → %i', (scope, w, fee) => expect(feeByBracket(scope, w)).toBe(fee));
  it('adds the per-500g surcharge above 2 kg (rounded up)', () => {
    expect(feeByBracket('LIEN_MIEN', 2001)).toBe(87000 + 12500);
    expect(feeByBracket('NOI_MIEN', 3000)).toBe(64000 + 2 * 5000);
  });
  it('treats negative/NaN weights as 0', () => {
    expect(feeByBracket('NOI_CUM', -5)).toBe(17000);
    expect(feeByBracket('NOI_CUM', Number.NaN)).toBe(17000);
  });
  it('fallback estimate: 25.000đ up to 1 kg, +5.000đ per 500 g', () => {
    expect(estimateFee(900)).toBe(25000);
    expect(estimateFee(1600)).toBe(35000);
  });
});

describe('detectScope (region rules)', () => {
  const names: Record<number, string> = { 1: 'Thành phố Hà Nội', 31: 'Thành phố Hải Phòng', 79: 'Thành phố Hồ Chí Minh', 48: 'Thành phố Đà Nẵng', 92: 'Thành phố Cần Thơ', 99: '' };
  afterEach(() => setProvinceLookupForTests(null));
  it('handles "Thành phố/Tỉnh" prefixes (regression DEF-T03)', async () => {
    setProvinceLookupForTests(async (c) => names[c] ?? '');
    expect(await detectScope(1, 31)).toBe('NOI_MIEN');
    expect(await detectScope(1, 79)).toBe('LIEN_MIEN_DAC_BIET');
    expect(await detectScope(48, 79)).toBe('LIEN_MIEN_DAC_BIET');
    expect(await detectScope(1, 92)).toBe('LIEN_MIEN');
    expect(await detectScope(1, 1)).toBe('LIEN_CUM');
  });
  it('unknown province never undercharges (LIEN_MIEN)', async () => {
    setProvinceLookupForTests(async (c) => names[c] ?? '');
    expect(await detectScope(1, 99)).toBe('LIEN_MIEN');
  });
  it('normVN strips accents and đ', () => expect(normVN('  Đà Nẵng!! ')).toBe('da nang'));
});

describe('getUnitPrice (single pricing rule shared by UI and API — DEF-T01)', () => {
  it('retail below thresholds', () => expect(getUnitPrice(189000, 1, 179000, 30)).toBe(189000));
  it('per-product wholesale price when qty ≥ wholesaleQty', () => expect(getUnitPrice(189000, 30, 179000, 30)).toBe(179000));
  it('default wholesale: −10.000đ from 30 pcs when no per-product rule', () => expect(getUnitPrice(59000, 30)).toBe(49000));
  it('default rule applies when qty ≥ 30 but below a higher per-product threshold', () => expect(getUnitPrice(100000, 35, 80000, 50)).toBe(90000));
  it('never negative', () => expect(getUnitPrice(5000, 40)).toBe(0));
  it('line total', () => expect(getLineTotal(59000, 30)).toBe(49000 * 30));
  it('roundToThousand', () => expect(roundToThousand(66499)).toBe(66000));
});
