import { StrictMode, lazy, Suspense, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Outlet, RouterProvider, ScrollRestoration } from 'react-router-dom';
import './app/globals.css';
import { Providers } from '@/components/Providers';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { AdminGuard } from '@/components/AdminGuard';
import { Loading } from '@/components/PageState';
import HomePage from './app/page';

const page = (load: () => Promise<{ default: ComponentType }>) => {
  const C = lazy(load);
  return <C />;
};
const admin = (load: () => Promise<{ default: ComponentType }>) => <AdminGuard>{page(load)}</AdminGuard>;

function Layout() {
  return (
    <Providers>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Bỏ qua tới nội dung</a>
      <Navbar />
      <main id="main" className="mx-auto max-w-6xl px-4 py-8">
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <ScrollRestoration />
    </Providers>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/products', element: page(() => import('./app/products/page')) },
      { path: '/products/:slug', element: page(() => import('./app/products/[slug]/page')) },
      { path: '/about', element: page(() => import('./app/about/page')) },
      { path: '/contact', element: page(() => import('./app/contact/page')) },
      { path: '/cart', element: page(() => import('./app/cart/page')) },
      { path: '/checkout', element: page(() => import('./app/checkout/page')) },
      { path: '/checkout/deposit/:code', element: page(() => import('./app/checkout/deposit/[code]/page')) },
      { path: '/orders', element: page(() => import('./app/orders/page')) },
      { path: '/orders/:code', element: page(() => import('./app/orders/[code]/page')) },
      { path: '/account', element: page(() => import('./app/account/page')) },
      { path: '/login', element: page(() => import('./app/login/page')) },
      { path: '/register', element: page(() => import('./app/register/page')) },
      { path: '/forgot-password', element: page(() => import('./app/forgot-password/page')) },
      { path: '/reset-password', element: page(() => import('./app/reset-password/page')) },
      { path: '/admin', element: page(() => import('./app/admin/page')) },
      { path: '/admin/orders', element: page(() => import('./app/admin/orders/page')) },
      { path: '/admin/orders/:code', element: admin(() => import('./app/admin/orders/[code]/page')) },
      { path: '/admin/products', element: page(() => import('./app/admin/products/page')) },
      { path: '/admin/products/new', element: admin(() => import('./app/admin/products/new/page')) },
      { path: '/admin/products/:id', element: admin(() => import('./app/admin/products/[id]/page')) },
      { path: '/admin/reports', element: admin(() => import('./app/admin/reports/page')) },
      { path: '/admin/site', element: admin(() => import('./app/admin/site/page')) },
      { path: '*', element: <div className="py-16 text-center text-stone-700">Không tìm thấy trang.</div> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
