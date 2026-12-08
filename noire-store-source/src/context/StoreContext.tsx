import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, ApiError } from '../lib/api.ts';
import type { BootstrapData, CartSummary, Customer } from '../lib/types.ts';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}

interface StoreContextValue {
  route: string;
  navigate: (to: string) => void;
  bootstrap: BootstrapData | null;
  bootstrapLoading: boolean;
  refreshBootstrap: () => Promise<void>;
  customer: Customer | null;
  authMode: 'development' | 'sms';
  refreshCustomer: () => Promise<void>;
  logoutCustomer: () => Promise<void>;
  cart: CartSummary | null;
  cartLoading: boolean;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  refreshCart: () => Promise<void>;
  addToCart: (productId: number, variantId: number, quantity?: number) => Promise<void>;
  updateCartItemQuantity: (cartItemId: number, quantity: number) => Promise<void>;
  removeCartItem: (cartItemId: number) => Promise<void>;
  favoriteIds: number[];
  toggleFavorite: (productId: number) => Promise<void>;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [bootstrapLoading, setBootstrapLoading] = useState(true);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [authMode, setAuthMode] = useState<'development' | 'sms'>('development');
  const [cart, setCart] = useState<CartSummary | null>(null);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: 'neutral' | 'success' | 'error' = 'neutral') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to !== window.location.pathname) {
      window.history.pushState({}, '', to);
    }
    setRoute(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiFetch<BootstrapData>('/api/store/bootstrap');
      setBootstrap(data);
      setAuthMode(data.authMode);
    } finally {
      setBootstrapLoading(false);
    }
  }, []);

  const refreshCart = useCallback(async () => {
    setCartLoading(true);
    try {
      const data = await apiFetch<CartSummary>('/api/store/cart');
      setCart(data);
    } finally {
      setCartLoading(false);
    }
  }, []);

  const refreshFavorites = useCallback(async (isLoggedIn: boolean) => {
    if (!isLoggedIn) {
      setFavoriteIds([]);
      return;
    }
    try {
      const res = await apiFetch<{ productIds: number[] }>('/api/customer/favorites');
      setFavoriteIds(res.productIds);
    } catch {
      setFavoriteIds([]);
    }
  }, []);

  const refreshCustomer = useCallback(async () => {
    try {
      const res = await apiFetch<{ customer: Customer | null; authMode: 'development' | 'sms' }>(
        '/api/customer/me'
      );
      setCustomer(res.customer);
      setAuthMode(res.authMode);
      await refreshFavorites(Boolean(res.customer));
    } catch {
      setCustomer(null);
      setFavoriteIds([]);
    }
  }, [refreshFavorites]);

  useEffect(() => {
    refreshBootstrap();
    refreshCustomer();
    refreshCart();
  }, [refreshBootstrap, refreshCustomer, refreshCart]);

  const logoutCustomer = useCallback(async () => {
    await apiFetch('/api/customer/auth/logout', { method: 'POST' });
    setCustomer(null);
    setFavoriteIds([]);
    await refreshCart();
    notify('با موفقیت از حساب کاربری خارج شدید.', 'neutral');
  }, [notify, refreshCart]);

  const addToCart = useCallback(
    async (productId: number, variantId: number, quantity = 1) => {
      try {
        const updated = await apiFetch<CartSummary>('/api/store/cart/items', {
          method: 'POST',
          body: JSON.stringify({ productId, variantId, quantity }),
        });
        setCart(updated);
        setCartOpen(true);
        notify('محصول با موفقیت به سبد خرید اضافه شد.', 'success');
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'افزودن به سبد انجام نشد.';
        notify(msg, 'error');
      }
    },
    [notify]
  );

  const updateCartItemQuantity = useCallback(
    async (cartItemId: number, quantity: number) => {
      try {
        const updated = await apiFetch<CartSummary>(`/api/store/cart/items/${cartItemId}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity }),
        });
        setCart(updated);
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'به‌روزرسانی سبد انجام نشد.';
        notify(msg, 'error');
      }
    },
    [notify]
  );

  const removeCartItem = useCallback(
    async (cartItemId: number) => {
      try {
        const updated = await apiFetch<CartSummary>(`/api/store/cart/items/${cartItemId}`, {
          method: 'DELETE',
        });
        setCart(updated);
        notify('آیتم از سبد خرید حذف شد.', 'neutral');
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'حذف آیتم انجام نشد.';
        notify(msg, 'error');
      }
    },
    [notify]
  );

  const toggleFavorite = useCallback(
    async (productId: number) => {
      if (!customer) {
        notify('برای ذخیره در علاقه‌مندی‌ها، ابتدا وارد حساب کاربری شوید.', 'neutral');
        setAuthModalOpen(true);
        return;
      }
      const isFav = favoriteIds.includes(productId);
      try {
        if (isFav) {
          await apiFetch(`/api/customer/favorites/${productId}`, { method: 'DELETE' });
          setFavoriteIds((prev) => prev.filter((id) => id !== productId));
          notify('از لیست علاقه‌مندی‌ها حذف شد.', 'neutral');
        } else {
          await apiFetch(`/api/customer/favorites/${productId}`, { method: 'POST' });
          setFavoriteIds((prev) => [...prev, productId]);
          notify('به لیست علاقه‌مندی‌ها اضافه شد.', 'success');
        }
      } catch (err) {
        notify(err instanceof ApiError ? err.message : 'خطا در به‌روزرسانی علاقه‌مندی‌ها.', 'error');
      }
    },
    [customer, favoriteIds, notify]
  );

  return (
    <StoreContext.Provider
      value={{
        route,
        navigate,
        bootstrap,
        bootstrapLoading,
        refreshBootstrap,
        customer,
        authMode,
        refreshCustomer,
        logoutCustomer,
        cart,
        cartLoading,
        cartOpen,
        setCartOpen,
        refreshCart,
        addToCart,
        updateCartItemQuantity,
        removeCartItem,
        favoriteIds,
        toggleFavorite,
        authModalOpen,
        setAuthModalOpen,
        notify,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-lg border text-sm shadow-sm transition-all duration-200 ${
              t.tone === 'error'
                ? 'bg-[#FFF5F5] border-[#FECACA] text-[#991B1B]'
                : t.tone === 'success'
                  ? 'bg-[#121110] border-[#121110] text-[#FAF8F5]'
                  : 'bg-[#FFFFFF] border-[#E5DFD5] text-[#1C1917]'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
