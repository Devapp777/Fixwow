/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { read, write } from '../lib/storage';
import { DEFAULT_CITY_SLUG, getCity } from '../data/cities';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  /* Theme ------------------------------------------------------------ */
  const [theme, setTheme] = useState(() => read('theme', null) || 'light');
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0a1624' : '#f6f3ee');
    write('theme', theme);
  }, [theme]);
  const toggleTheme = useCallback(() => setTheme((t) => (t === 'light' ? 'dark' : 'light')), []);

  /* City -------------------------------------------------------------- */
  const [citySlug, setCitySlugState] = useState(() => {
    const s = read('city', DEFAULT_CITY_SLUG);
    return getCity(s) ? s : DEFAULT_CITY_SLUG;
  });
  const setCitySlug = useCallback((slug) => {
    if (!getCity(slug)) return;
    setCitySlugState(slug);
    write('city', slug);
  }, []);
  const city = getCity(citySlug);

  /* Cart (starts empty, persisted) ------------------------------------- */
  const [cart, setCart] = useState(() => read('cart', []));
  useEffect(() => write('cart', cart), [cart]);
  const [cartOpen, setCartOpen] = useState(false);

  const addToCart = useCallback((item) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) return prev.map((i) => (i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i));
      return [...prev, { ...item, quantity: 1 }];
    });
    setCartOpen(true);
  }, []);
  const updateQuantity = useCallback((id, qty) => {
    setCart((prev) => (qty <= 0 ? prev.filter((i) => i.id !== id) : prev.map((i) => (i.id === id ? { ...i, quantity: qty } : i))));
  }, []);
  const removeFromCart = useCallback((id) => setCart((prev) => prev.filter((i) => i.id !== id)), []);
  const clearCart = useCallback(() => setCart([]), []);

  /* Booking modal ------------------------------------------------------- */
  const [booking, setBooking] = useState({ open: false, preset: null });
  const openBooking = useCallback((preset = null) => setBooking({ open: true, preset }), []);
  const closeBooking = useCallback(() => setBooking((b) => ({ ...b, open: false })), []);

  const value = useMemo(
    () => ({
      theme, toggleTheme,
      city, citySlug, setCitySlug,
      cart, cartOpen, setCartOpen, addToCart, updateQuantity, removeFromCart, clearCart,
      cartCount: cart.reduce((a, i) => a + i.quantity, 0),
      booking, openBooking, closeBooking,
    }),
    [theme, toggleTheme, city, citySlug, setCitySlug, cart, cartOpen, addToCart, updateQuantity, removeFromCart, clearCart, booking, openBooking, closeBooking]
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
