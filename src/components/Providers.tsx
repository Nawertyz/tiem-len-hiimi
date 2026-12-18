import type { ReactNode } from 'react';
import { SessionProvider } from '@/lib/session';
import { CartProvider } from '@/components/cart/CartContext';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <CartProvider>{children}</CartProvider>
    </SessionProvider>
  );
}
