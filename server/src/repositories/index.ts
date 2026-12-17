import type { SqliteConnection } from '../config/Database';
import { Dish, Order, OrderItem, OrderStatus, Restaurant, User } from '../domain/types';

/**
 * Репозиторії (GRASP: Pure Fabrication, Information Expert щодо збереження).
 * Ізолюють SQL від бізнес-логіки; сервіси залежать від цих класів,
 * а не від драйвера БД (DIP).
 */
type DB = SqliteConnection;

export class UserRepository {
  constructor(private db: DB) {}
  findById(id: number): User | undefined {
    return this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as User | undefined;
  }
  findByEmail(email: string): User | undefined {
    return this.db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase()) as User | undefined;
  }
  findAll(): User[] {
    return this.db.prepare(`SELECT u.*, (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id AND o.status = 'DELIVERED') AS delivered_orders
      FROM users u ORDER BY u.id`).all() as User[];
  }
  create(u: { name: string; email: string; password_hash: string; phone?: string; address?: string; role?: string }): number {
    const r = this.db.prepare('INSERT INTO users (name, email, password_hash, phone, address, role) VALUES (?, ?, ?, ?, ?, ?)')
      .run(u.name, u.email.toLowerCase(), u.password_hash, u.phone ?? null, u.address ?? null, u.role ?? 'CUSTOMER');
    return Number(r.lastInsertRowid);
  }
  updateProfile(id: number, p: { name: string; phone: string | null; address: string | null; lat: number | null; lng: number | null }) {
    this.db.prepare('UPDATE users SET name = ?, phone = ?, address = ?, lat = ?, lng = ? WHERE id = ?')
      .run(p.name, p.phone, p.address, p.lat, p.lng, id);
  }
  setLoyaltyCard(id: number, card: string) { this.db.prepare('UPDATE users SET loyalty_card = ? WHERE id = ?').run(card, id); }
  addBonus(id: number, delta: number) { this.db.prepare('UPDATE users SET bonus_points = MAX(0, bonus_points + ?) WHERE id = ?').run(delta, id); }
  countDeliveredOrders(id: number): number {
    return (this.db.prepare(`SELECT COUNT(*) c FROM orders WHERE user_id = ? AND status = 'DELIVERED'`).get(id) as { c: number }).c;
  }
}

export interface RestaurantFilter { cuisine?: string; maxPrice?: number; maxTime?: number; q?: string; sort?: string; includeInactive?: boolean }

export class RestaurantRepository {
  constructor(private db: DB) {}
  private baseSelect = `SELECT r.*,
      ROUND((SELECT AVG(rating) FROM reviews v WHERE v.restaurant_id = r.id), 1) AS rating,
      (SELECT COUNT(*) FROM reviews v WHERE v.restaurant_id = r.id) AS reviews_count,
      ROUND((SELECT AVG(price) FROM dishes d WHERE d.restaurant_id = r.id), 0) AS avg_price
    FROM restaurants r`;

  findAll(f: RestaurantFilter = {}): Restaurant[] {
    const where: string[] = []; const params: unknown[] = [];
    if (!f.includeInactive) where.push('r.is_active = 1');
    if (f.cuisine) { where.push('r.cuisine = ?'); params.push(f.cuisine); }
    if (f.maxTime) { where.push('r.delivery_time_min <= ?'); params.push(f.maxTime); }
    if (f.q) { where.push(`(r.name LIKE ? OR EXISTS (SELECT 1 FROM dishes d WHERE d.restaurant_id = r.id AND d.name LIKE ?))`); params.push(`%${f.q}%`, `%${f.q}%`); }
    let sql = `SELECT * FROM (${this.baseSelect}${where.length ? ' WHERE ' + where.join(' AND ') : ''})`;
    if (f.maxPrice) { sql += ' WHERE avg_price <= ?'; params.push(f.maxPrice); }
    const order = { rating: 'rating DESC NULLS LAST', time: 'delivery_time_min ASC', price: 'avg_price ASC' }[f.sort ?? ''] ?? 'id ASC';
    return this.db.prepare(`${sql} ORDER BY ${order}`).all(...params) as Restaurant[];
  }
  findById(id: number): Restaurant | undefined {
    return this.db.prepare(`${this.baseSelect} WHERE r.id = ?`).get(id) as Restaurant | undefined;
  }
  cuisines(): string[] {
    return (this.db.prepare('SELECT DISTINCT cuisine FROM restaurants WHERE is_active = 1 ORDER BY cuisine').all() as { cuisine: string }[]).map(r => r.cuisine);
  }
  create(r: Omit<Restaurant, 'id'>): number {
    const res = this.db.prepare(`INSERT INTO restaurants (name, description, cuisine, image, address, lat, lng, delivery_time_min, is_active)
      VALUES (@name, @description, @cuisine, @image, @address, @lat, @lng, @delivery_time_min, @is_active)`).run(r);
    return Number(res.lastInsertRowid);
  }
  update(id: number, r: Partial<Restaurant>) {
    const cur = this.findById(id); if (!cur) return;
    const m = { ...cur, ...r, id };
    this.db.prepare(`UPDATE restaurants SET name=@name, description=@description, cuisine=@cuisine, image=@image, address=@address,
      lat=@lat, lng=@lng, delivery_time_min=@delivery_time_min, is_active=@is_active WHERE id=@id`).run({
      id: m.id, name: m.name, description: m.description, cuisine: m.cuisine, image: m.image, address: m.address,
      lat: m.lat, lng: m.lng, delivery_time_min: m.delivery_time_min, is_active: m.is_active ? 1 : 0 });
  }
  delete(id: number) { this.db.prepare('DELETE FROM restaurants WHERE id = ?').run(id); }
}

export class DishRepository {
  constructor(private db: DB) {}
  findByRestaurant(restaurantId: number): Dish[] {
    return this.db.prepare('SELECT * FROM dishes WHERE restaurant_id = ? ORDER BY category, id').all(restaurantId) as Dish[];
  }
  findByIds(ids: number[]): Map<number, Dish> {
    if (!ids.length) return new Map();
    const rows = this.db.prepare(`SELECT * FROM dishes WHERE id IN (${ids.map(() => '?').join(',')})`).all(...ids) as Dish[];
    return new Map(rows.map(d => [d.id, d]));
  }
  create(d: Omit<Dish, 'id'>): number {
    return Number(this.db.prepare(`INSERT INTO dishes (restaurant_id, name, description, category, price, image, is_available)
      VALUES (@restaurant_id, @name, @description, @category, @price, @image, @is_available)`).run(d).lastInsertRowid);
  }
  update(id: number, d: Partial<Dish>) {
    const cur = this.db.prepare('SELECT * FROM dishes WHERE id = ?').get(id) as Dish | undefined; if (!cur) return;
    const m = { ...cur, ...d, id, is_available: (d.is_available ?? cur.is_available) ? 1 : 0 };
    this.db.prepare(`UPDATE dishes SET name=@name, description=@description, category=@category, price=@price, image=@image,
      is_available=@is_available WHERE id=@id`).run({ id: m.id, name: m.name, description: m.description, category: m.category,
      price: m.price, image: m.image, is_available: m.is_available });
  }
  delete(id: number) { this.db.prepare('DELETE FROM dishes WHERE id = ?').run(id); }
}

export class OrderRepository {
  constructor(private db: DB) {}
  transaction<T>(fn: () => T): T { return this.db.transaction(fn)(); }

  insert(o: Omit<Order, 'id' | 'created_at' | 'updated_at' | 'courier_started_at'>, items: OrderItem[]): number {
    const id = Number(this.db.prepare(`INSERT INTO orders (user_id, restaurant_id, status, delivery_type, payment_method, payment_status, payment_tx,
      subtotal, delivery_fee, discount, bonus_used, bonus_earned, total, address, lat, lng, comment, eta_minutes)
      VALUES (@user_id, @restaurant_id, @status, @delivery_type, @payment_method, @payment_status, @payment_tx,
      @subtotal, @delivery_fee, @discount, @bonus_used, @bonus_earned, @total, @address, @lat, @lng, @comment, @eta_minutes)`).run(o).lastInsertRowid);
    const ins = this.db.prepare('INSERT INTO order_items (order_id, dish_id, name, price, quantity) VALUES (?, ?, ?, ?, ?)');
    for (const i of items) ins.run(id, i.dish_id, i.name, i.price, i.quantity);
    this.addHistory(id, o.status);
    return id;
  }
  findById(id: number): Order | undefined {
    const o = this.db.prepare(`SELECT o.*, r.name AS restaurant_name FROM orders o JOIN restaurants r ON r.id = o.restaurant_id WHERE o.id = ?`).get(id) as Order | undefined;
    if (o) o.items = this.items(id);
    return o;
  }
  items(orderId: number): OrderItem[] {
    return this.db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId) as OrderItem[];
  }
  history(orderId: number) {
    return this.db.prepare('SELECT status, changed_at FROM order_status_history WHERE order_id = ? ORDER BY id').all(orderId);
  }
  findByUser(userId: number): Order[] {
    const rows = this.db.prepare(`SELECT o.*, r.name AS restaurant_name, r.image AS restaurant_image FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
      WHERE o.user_id = ? ORDER BY o.id DESC`).all(userId) as Order[];
    rows.forEach(r => (r.items = this.items(r.id)));
    return rows;
  }
  findAll(status?: string): Order[] {
    const rows = this.db.prepare(`SELECT o.*, r.name AS restaurant_name, u.name AS user_name FROM orders o
      JOIN restaurants r ON r.id = o.restaurant_id JOIN users u ON u.id = o.user_id
      ${status ? 'WHERE o.status = ?' : ''} ORDER BY o.id DESC`).all(...(status ? [status] : [])) as Order[];
    rows.forEach(r => (r.items = this.items(r.id)));
    return rows;
  }
  updateStatus(id: number, status: OrderStatus) {
    const extra = status === 'DELIVERING' ? ", courier_started_at = datetime('now')" : '';
    this.db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now')${extra} WHERE id = ?`).run(status, id);
    this.addHistory(id, status);
  }
  setPayment(id: number, status: string, tx: string | null) {
    this.db.prepare('UPDATE orders SET payment_status = ?, payment_tx = COALESCE(?, payment_tx) WHERE id = ?').run(status, tx, id);
  }
  setBonusEarned(id: number, pts: number) { this.db.prepare('UPDATE orders SET bonus_earned = ? WHERE id = ?').run(pts, id); }
  private addHistory(id: number, status: string) {
    this.db.prepare('INSERT INTO order_status_history (order_id, status) VALUES (?, ?)').run(id, status);
  }
}

export class ReviewRepository {
  constructor(private db: DB) {}
  findByRestaurant(restaurantId: number) {
    return this.db.prepare(`SELECT v.*, u.name AS user_name FROM reviews v JOIN users u ON u.id = v.user_id
      WHERE v.restaurant_id = ? ORDER BY v.id DESC`).all(restaurantId);
  }
  exists(userId: number, orderId: number): boolean {
    return !!this.db.prepare('SELECT 1 FROM reviews WHERE user_id = ? AND order_id = ?').get(userId, orderId);
  }
  create(v: { user_id: number; restaurant_id: number; order_id: number; rating: number; comment: string | null }) {
    this.db.prepare('INSERT INTO reviews (user_id, restaurant_id, order_id, rating, comment) VALUES (@user_id, @restaurant_id, @order_id, @rating, @comment)').run(v);
  }
  reviewedOrderIds(userId: number): number[] {
    return (this.db.prepare('SELECT order_id FROM reviews WHERE user_id = ?').all(userId) as { order_id: number }[]).map(r => r.order_id);
  }
}

export class FavoriteRepository {
  constructor(private db: DB) {}
  list(userId: number): number[] {
    return (this.db.prepare('SELECT restaurant_id FROM favorites WHERE user_id = ?').all(userId) as { restaurant_id: number }[]).map(r => r.restaurant_id);
  }
  toggle(userId: number, restaurantId: number): boolean {
    const del = this.db.prepare('DELETE FROM favorites WHERE user_id = ? AND restaurant_id = ?').run(userId, restaurantId);
    if (del.changes) return false;
    this.db.prepare('INSERT INTO favorites (user_id, restaurant_id) VALUES (?, ?)').run(userId, restaurantId);
    return true;
  }
}

export class NotificationRepository {
  constructor(private db: DB) {}
  create(n: { user_id: number; type: string; title: string; message: string }) {
    this.db.prepare('INSERT INTO notifications (user_id, type, title, message) VALUES (@user_id, @type, @title, @message)').run(n);
  }
  createForAllCustomers(type: string, title: string, message: string) {
    this.db.prepare(`INSERT INTO notifications (user_id, type, title, message) SELECT id, ?, ?, ? FROM users WHERE role = 'CUSTOMER'`).run(type, title, message);
  }
  list(userId: number) {
    return this.db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(userId);
  }
  markAllRead(userId: number) { this.db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(userId); }
}

export class SettingsRepository {
  constructor(private db: DB) {}
  all(): Record<string, string> {
    const rows = this.db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
    return Object.fromEntries(rows.map(r => [r.key, r.value]));
  }
  set(key: string, value: string) {
    this.db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
  }
}

export class ReportRepository {
  constructor(private db: DB) {}
  summary() {
    return this.db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(CASE WHEN status='DELIVERED' THEN total END),0) AS revenue,
      COALESCE(ROUND(AVG(total),2),0) AS avg_check, (SELECT COUNT(*) FROM users WHERE role='CUSTOMER') AS customers FROM orders`).get();
  }
  byStatus() { return this.db.prepare('SELECT status, COUNT(*) AS count FROM orders GROUP BY status').all(); }
  topRestaurants() {
    return this.db.prepare(`SELECT r.name, COUNT(o.id) AS orders, COALESCE(SUM(o.total),0) AS revenue FROM restaurants r
      LEFT JOIN orders o ON o.restaurant_id = r.id AND o.status != 'CANCELLED' GROUP BY r.id ORDER BY orders DESC LIMIT 5`).all();
  }
  byDeliveryType() { return this.db.prepare('SELECT delivery_type, COUNT(*) AS count FROM orders GROUP BY delivery_type').all(); }
}
