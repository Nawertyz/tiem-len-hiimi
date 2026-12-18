import { act, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { CartProvider, readStoredCart, useCart } from '@/components/cart/CartContext';
import { safeRedirect } from '@/lib/redirect';
import { buildStepsFromOrder } from '@/lib/orderTimeline';
import { STATUS_LABEL } from '@/lib/types';
import { formatVND } from '@/lib/money';

describe('safeRedirect (login callbackUrl — open redirect fix)', () => {
  it.each([
    ['/orders/HIIMI123456', '/orders/HIIMI123456'],
    ['/products?q=len#top', '/products?q=len#top'],
    ['//evil.example', '/'],
    ['/\\evil.example', '/'],
    ['https://evil.example', '/'],
    ['javascript:alert(1)', '/'],
    ['/%0d%0aSet-Cookie:x', '/%0d%0aSet-Cookie:x'],
    ['', '/'],
    [null, '/'],
  ])('%s → %s', (input, expected) => expect(safeRedirect(input as string | null)).toBe(expected));
});

describe('cart storage', () => {
  beforeEach(() => localStorage.clear());
  it('ignores corrupt JSON instead of crashing', () => {
    localStorage.setItem('hiimi_cart_v1', '{not json');
    expect(readStoredCart()).toEqual([]);
  });
  it('drops malformed rows and normalises qty', () => {
    localStorage.setItem('hiimi_cart_v1', JSON.stringify([{ productId: 'a', qty: -3, price: '1000' }, { qty: 2 }, 5]));
    expect(readStoredCart()).toEqual([{ productId: 'a', qty: 1, price: 1000 }]);
  });

  function Probe() {
    const c = useCart();
    return (
      <div>
        <span data-testid="count">{c.count}</span>
        <span data-testid="total">{c.total}</span>
        <button onClick={() => c.add({ productId: 'p1', name: 'Gấu', price: 59000, image: '', slug: 'gau', stock: 3 }, 5)}>add</button>
      </div>
    );
  }
  it('keeps a saved cart across reloads and clamps to stock', async () => {
    localStorage.setItem('hiimi_cart_v1', JSON.stringify([{ productId: 'p0', name: 'A', price: 10000, image: '', slug: 'a', qty: 2 }]));
    const { unmount } = render(<CartProvider><Probe /></CartProvider>);
    expect(screen.getByTestId('count').textContent).toBe('2');
    await act(async () => screen.getByText('add').click());
    expect(screen.getByTestId('count').textContent).toBe('5');
    expect(screen.getByTestId('total').textContent).toBe(String(2 * 10000 + 3 * 59000));
    unmount();
    expect(JSON.parse(localStorage.getItem('hiimi_cart_v1')!)).toHaveLength(2);
  });
});

describe('order timeline', () => {
  it('marks payment done and making active for DANG_LAM_HANG', () => {
    const s = buildStepsFromOrder({ status: 'DANG_LAM_HANG', createdAt: '2026-12-01T03:00:00Z', depositApprovedAt: '2026-12-01T04:00:00Z', makingStartedAt: '2026-12-01T05:00:00Z' });
    expect(s.map((x) => x.state)).toEqual(['done', 'done', 'active', 'todo']);
  });
  it('shows "đang đối soát" while awaiting confirmation', () => {
    const s = buildStepsFromOrder({ status: 'CHO_DUYET_COC', createdAt: '2026-12-01T03:00:00Z' });
    expect(s[1].state).toBe('active');
  });
});

describe('status labels', () => {
  it('cover every status allowed by the database CHECK constraint', () => {
    const sql = readFileSync('worker/migrations/0001_initial_schema.sql', 'utf8');
    const m = sql.match(/status\s+TEXT[^,]*CHECK\s*\(\s*status\s+IN\s*\(([^)]*)\)/i);
    expect(m).toBeTruthy();
    const statuses = m![1].split(',').map((x: string) => x.trim().replace(/'/g, ''));
    for (const st of statuses) expect(STATUS_LABEL[st], st).toBeTruthy();
  });
  it('formats VND', () => expect(formatVND(66000).replace(/\s/g, ' ')).toMatch(/66\.000\s?₫/));
});
