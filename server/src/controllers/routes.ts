import { Router, Request, Response } from 'express';
import { AppError } from '../domain/types';
import { Container } from '../container';
import { authenticate, requireAdmin } from '../middleware/auth';
import { publicUser } from '../services/AuthService';
import { SseOrderObserver } from '../services/observers';

/**
 * REST-контролери. Тонкий шар: розбір HTTP-запиту → виклик сервісу → JSON.
 * Бізнес-логіки тут немає (SRP, GRASP Controller).
 */
export function buildRouter(c: Container): Router {
  const r = Router();
  const auth = authenticate(c.auth);
  const id = (req: Request, key = 'id') => {
    const v = Number(req.params[key]);
    if (!Number.isInteger(v) || v <= 0) throw new AppError(400, 'Невірний ідентифікатор');
    return v;
  };

  // ---------- Auth ----------
  r.post('/auth/register', (req, res) => { res.status(201).json(c.auth.register(req.body ?? {})); });
  r.post('/auth/login', (req, res) => { res.json(c.auth.login(req.body?.email, req.body?.password)); });
  r.get('/auth/me', auth, (req, res) => { res.json(publicUser(c.repos.users.findById(req.user!.id)!)); });

  // ---------- Каталог ----------
  r.get('/restaurants', (req, res) => {
    const q = req.query;
    res.json(c.repos.restaurants.findAll({
      cuisine: (q.cuisine as string) || undefined, q: (q.q as string) || undefined,
      maxPrice: q.maxPrice ? Number(q.maxPrice) : undefined, maxTime: q.maxTime ? Number(q.maxTime) : undefined,
      sort: q.sort as string,
    }));
  });
  r.get('/cuisines', (_req, res) => { res.json(c.repos.restaurants.cuisines()); });
  r.get('/restaurants/:id', (req, res) => {
    const rest = c.repos.restaurants.findById(id(req));
    if (!rest || !rest.is_active) throw new AppError(404, 'Заклад не знайдено');
    res.json({ ...rest, dishes: c.repos.dishes.findByRestaurant(rest.id).filter(d => d.is_available), reviews: c.repos.reviews.findByRestaurant(rest.id) });
  });
  r.get('/settings/public', (_req, res) => { res.json(c.settings.get()); });

  // ---------- Кабінет ----------
  r.put('/me', auth, (req, res) => {
    const b = req.body ?? {};
    if (!b.name?.trim()) throw new AppError(400, 'Ім\'я обов\'язкове');
    c.repos.users.updateProfile(req.user!.id, { name: b.name.trim(), phone: b.phone || null, address: b.address || null,
      lat: b.lat ?? req.user!.lat, lng: b.lng ?? req.user!.lng });
    res.json(publicUser(c.repos.users.findById(req.user!.id)!));
  });
  r.get('/me/loyalty', auth, (req, res) => { res.json(c.loyalty.status(req.user!)); });
  r.get('/me/favorites', auth, (req, res) => { res.json(c.repos.favorites.list(req.user!.id)); });
  r.post('/me/favorites/:id', auth, (req, res) => { res.json({ favorite: c.repos.favorites.toggle(req.user!.id, id(req)) }); });
  r.get('/me/notifications', auth, (req, res) => { res.json(c.repos.notifications.list(req.user!.id)); });
  r.post('/me/notifications/read', auth, (req, res) => { c.repos.notifications.markAllRead(req.user!.id); res.json({ ok: true }); });

  // ---------- Замовлення ----------
  r.post('/orders/quote', auth, (req, res) => { res.json(c.checkout.quote(req.user!, req.body)); });
  r.post('/orders', auth, async (req, res) => { res.status(201).json(await c.checkout.placeOrder(req.user!, req.body)); });
  r.get('/orders', auth, (req, res) => { res.json(c.orders.listForUser(req.user!.id)); });
  r.get('/orders/:id', auth, (req, res) => { res.json(c.orders.getForUser(req.user!, id(req))); });
  r.post('/orders/:id/reorder', auth, async (req, res) => { res.status(201).json(await c.checkout.reorder(req.user!, id(req), req.body?.cardNumber)); });
  r.post('/orders/:id/cancel', auth, (req, res) => { res.json(c.orders.cancel(req.user!, id(req))); });
  r.post('/orders/:id/review', auth, (req, res) => { c.orders.addReview(req.user!, id(req), Number(req.body?.rating), req.body?.comment ?? null); res.status(201).json({ ok: true }); });
  r.get('/orders/:id/tracking', auth, (req, res) => { res.json(c.orders.tracking(req.user!, id(req))); });

  // Server-Sent Events: живі оновлення статусу (Observer → браузер)
  r.get('/orders/:id/stream', auth, (req: Request, res: Response) => {
    const orderId = id(req);
    c.orders.getForUser(req.user!, orderId);
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.flushHeaders();
    const send = (data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`);
    const unsubscribe = c.bus.subscribe(new SseOrderObserver(orderId, send));
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => { clearInterval(ping); unsubscribe(); });
  });

  // ---------- Адмін-панель ----------
  const admin = Router();
  admin.use(auth, requireAdmin);
  admin.get('/restaurants', (_req, res) => { res.json(c.repos.restaurants.findAll({ includeInactive: true })); });
  admin.post('/restaurants', (req, res) => {
    const b = req.body ?? {};
    if (!b.name || !b.cuisine || !b.address) throw new AppError(400, 'Назва, кухня та адреса обов\'язкові');
    const newId = c.repos.restaurants.create({ name: b.name, description: b.description ?? null, cuisine: b.cuisine, image: b.image ?? '🍽️',
      address: b.address, lat: Number(b.lat) || 49.8397, lng: Number(b.lng) || 24.0297, delivery_time_min: Number(b.delivery_time_min) || 40, is_active: b.is_active === false ? 0 : 1 });
    res.status(201).json(c.repos.restaurants.findById(newId));
  });
  admin.put('/restaurants/:id', (req, res) => { c.repos.restaurants.update(id(req), req.body ?? {}); res.json(c.repos.restaurants.findById(id(req))); });
  admin.delete('/restaurants/:id', (req, res) => { c.repos.restaurants.update(id(req), { is_active: 0 }); res.json({ ok: true }); });
  admin.get('/restaurants/:id/dishes', (req, res) => { res.json(c.repos.dishes.findByRestaurant(id(req))); });
  admin.post('/restaurants/:id/dishes', (req, res) => {
    const b = req.body ?? {};
    if (!b.name || !(Number(b.price) > 0)) throw new AppError(400, 'Назва та ціна > 0 обов\'язкові');
    const dishId = c.repos.dishes.create({ restaurant_id: id(req), name: b.name, description: b.description ?? null, category: b.category ?? 'Інше',
      price: Number(b.price), image: b.image ?? '🍽️', is_available: b.is_available === false ? 0 : 1 });
    res.status(201).json({ id: dishId });
  });
  admin.put('/dishes/:id', (req, res) => { c.repos.dishes.update(id(req), req.body ?? {}); res.json({ ok: true }); });
  admin.delete('/dishes/:id', (req, res) => { c.repos.dishes.update(id(req), { is_available: 0 }); res.json({ ok: true }); });
  admin.get('/orders', (req, res) => { res.json(c.repos.orders.findAll((req.query.status as string) || undefined)); });
  admin.post('/orders/:id/advance', (req, res) => { res.json(c.orders.advance(id(req))); });
  admin.post('/orders/:id/cancel', (req, res) => { res.json(c.orders.cancel(req.user!, id(req))); });
  admin.get('/users', (_req, res) => { res.json(c.repos.users.findAll().map(publicUser)); });
  admin.put('/users/:id/card', (req, res) => {
    const card = req.body?.card;
    if (!['STANDARD', 'PREMIUM'].includes(card)) throw new AppError(400, 'Невідомий тип картки');
    c.repos.users.setLoyaltyCard(id(req), card);
    res.json({ ok: true });
  });
  admin.get('/settings', (_req, res) => { res.json(c.settings.get()); });
  admin.put('/settings', (req, res) => { res.json(c.settings.update(req.body ?? {})); });
  admin.post('/promotions', (req, res) => {
    const { title, message } = req.body ?? {};
    if (!title || !message) throw new AppError(400, 'Заголовок і текст обов\'язкові');
    c.bus.publish({ type: 'PROMO_PUBLISHED', title, message });
    res.status(201).json({ ok: true });
  });
  admin.get('/reports', (_req, res) => {
    res.json({ summary: c.repos.reports.summary(), byStatus: c.repos.reports.byStatus(),
      topRestaurants: c.repos.reports.topRestaurants(), byDeliveryType: c.repos.reports.byDeliveryType() });
  });
  r.use('/admin', admin);

  return r;
}
