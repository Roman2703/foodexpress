import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

export interface CartItem { dishId: number; name: string; price: number; image: string | null; quantity: number }
interface Cart { restaurantId: number | null; restaurantName: string; items: CartItem[] }
interface CartCtx extends Cart {
  add: (restaurant: { id: number; name: string }, dish: { id: number; name: string; price: number; image: string | null }) => void;
  setQty: (dishId: number, qty: number) => void;
  clear: () => void;
  count: number; subtotal: number;
}

const KEY = 'fe_cart';
const empty: Cart = { restaurantId: null, restaurantName: '', items: [] };
const Ctx = createContext<CartCtx>(null!);

/** Кошик зберігається на клієнті; у кошику можуть бути страви лише одного закладу. */
export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>(() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '') as Cart; } catch { return empty; } });
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* ignore */ } }, [cart]);

  const add: CartCtx['add'] = (r, d) => setCart(c => {
    if (c.restaurantId && c.restaurantId !== r.id && c.items.length &&
      !window.confirm(`У кошику страви з «${c.restaurantName}». Очистити кошик і додати страву з «${r.name}»?`)) return c;
    const base = c.restaurantId === r.id ? c : { restaurantId: r.id, restaurantName: r.name, items: [] };
    const existing = base.items.find(i => i.dishId === d.id);
    const items = existing
      ? base.items.map(i => (i.dishId === d.id ? { ...i, quantity: i.quantity + 1 } : i))
      : [...base.items, { dishId: d.id, name: d.name, price: d.price, image: d.image, quantity: 1 }];
    return { ...base, items };
  });
  const setQty = (dishId: number, qty: number) => setCart(c => {
    const items = qty <= 0 ? c.items.filter(i => i.dishId !== dishId) : c.items.map(i => (i.dishId === dishId ? { ...i, quantity: qty } : i));
    return items.length ? { ...c, items } : empty;
  });

  const count = cart.items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = cart.items.reduce((s, i) => s + i.quantity * i.price, 0);
  return <Ctx.Provider value={{ ...cart, add, setQty, clear: () => setCart(empty), count, subtotal }}>{children}</Ctx.Provider>;
}

export const useCart = () => useContext(Ctx);
