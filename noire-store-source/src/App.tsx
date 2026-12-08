import React from 'react';
import { AuthModal } from './components/AuthModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { Footer } from './components/Footer.tsx';
import { Navbar } from './components/Navbar.tsx';
import { StoreProvider, useStore } from './context/StoreContext.tsx';
import { AccountPage } from './pages/AccountPage.tsx';
import { CatalogPage } from './pages/CatalogPage.tsx';
import { CheckoutPage } from './pages/CheckoutPage.tsx';
import { FavoritesPage } from './pages/FavoritesPage.tsx';
import {
  AboutAtelierPage,
  CareGuidePage,
  ShippingReturnsPage,
  SizeGuidePage,
} from './pages/GuidePages.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { PaymentPage } from './pages/PaymentPage.tsx';
import { ProductDetailPage } from './pages/ProductDetailPage.tsx';
import { TrackOrderPage } from './pages/TrackOrderPage.tsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.tsx';

function AppRoutes() {
  const { route } = useStore();
  const cleanPath = route.split('?')[0].replace(/\/+$/, '') || '/';

  let page: React.ReactNode;
  if (cleanPath === '/') {
    page = <HomePage />;
  } else if (cleanPath === '/shop') {
    page = <CatalogPage />;
  } else if (cleanPath.startsWith('/category/')) {
    const slug = cleanPath.replace('/category/', '');
    page = <CatalogPage categorySlug={slug} />;
  } else if (cleanPath.startsWith('/product/')) {
    const slug = cleanPath.replace('/product/', '');
    page = <ProductDetailPage slug={slug} />;
  } else if (cleanPath === '/track') {
    page = <TrackOrderPage />;
  } else if (cleanPath === '/favorites') {
    page = <FavoritesPage />;
  } else if (cleanPath === '/account') {
    page = <AccountPage />;
  } else if (cleanPath === '/checkout') {
    page = <CheckoutPage />;
  } else if (cleanPath.startsWith('/payment/')) {
    const orderNumber = cleanPath.replace('/payment/', '');
    page = <PaymentPage orderNumber={orderNumber} />;
  } else if (cleanPath === '/guide/size') {
    page = <SizeGuidePage />;
  } else if (cleanPath === '/guide/care') {
    page = <CareGuidePage />;
  } else if (cleanPath === '/guide/shipping-returns') {
    page = <ShippingReturnsPage />;
  } else if (cleanPath === '/about') {
    page = <AboutAtelierPage />;
  } else if (cleanPath === '/admin') {
    page = <AdminDashboardPage />;
  } else {
    page = <HomePage />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1C1917]">
      <Navbar />
      <main className="flex-1">{page}</main>
      <Footer />
      <CartDrawer />
      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppRoutes />
    </StoreProvider>
  );
}
