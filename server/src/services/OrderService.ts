import { AppError, GeoPoint, Order, User } from '../domain/types';
import { OrderRepository, RestaurantRepository, ReviewRepository } from '../repositories';
import { stateFromStatus } from '../patterns/order/OrderState';
import { EventBus } from '../patterns/events/EventBus';
import { RouteProvider } from '../patterns/tracking/RouteProvider';

/** Хвилин «у дорозі» для симуляції руху кур'єра. */
export const COURIER_TRIP_SECONDS = 120;

export class OrderService {
  constructor(
    private orders: OrderRepository,
    private restaurants: RestaurantRepository,
    private reviews: ReviewRepository,
    private routes: RouteProvider,
    private bus: EventBus,
  ) {}

  listForUser(userId: number) {
    const reviewed = new Set(this.reviews.reviewedOrderIds(userId));
    return this.orders.findByUser(userId).map(o => ({ ...o, reviewed: reviewed.has(o.id) }));
  }

  getForUser(user: User, id: number) {
    const o = this.orders.findById(id);
    if (!o || (o.user_id !== user.id && user.role !== 'ADMIN')) throw new AppError(404, 'Замовлення не знайдено');
    return { ...o, history: this.orders.history(id), label: stateFromStatus(o.status).label };
  }

  /** Просування замовлення наступним станом (State). */
  advance(id: number): Order {
    const o = this.mustFind(id);
    const next = stateFromStatus(o.status).next(o.delivery_type);
    return this.transition(o, next.status);
  }

  cancel(user: User, id: number): Order {
    const o = this.mustFind(id);
    if (user.role !== 'ADMIN' && o.user_id !== user.id) throw new AppError(404, 'Замовлення не знайдено');
    const next = stateFromStatus(o.status).cancel();
    return this.transition(o, next.status);
  }

  private transition(o: Order, to: Order['status']): Order {
    this.orders.updateStatus(o.id, to);
    const updated = this.mustFind(o.id);
    this.bus.publish({ type: 'ORDER_STATUS_CHANGED', order: updated, from: o.status, to });
    return this.mustFind(o.id);
  }

  /** Дані для карти: маршрут кур'єра та його поточна позиція. */
  tracking(user: User, id: number) {
    const o = this.getForUser(user, id);
    const r = this.restaurants.findById(o.restaurant_id)!;
    const from: GeoPoint = { lat: r.lat, lng: r.lng };
    const to: GeoPoint | null = o.lat != null && o.lng != null ? { lat: o.lat, lng: o.lng } : null;
    const route = to ? this.routes.buildRoute(from, to) : [];
    let progress = 0;
    if (o.status === 'DELIVERING' && o.courier_started_at) {
      const elapsed = (Date.now() - Date.parse(o.courier_started_at.replace(' ', 'T') + 'Z')) / 1000;
      progress = Math.min(1, elapsed / COURIER_TRIP_SECONDS);
    } else if (o.status === 'DELIVERED') progress = 1;
    const idx = route.length ? Math.min(route.length - 1, Math.floor(progress * (route.length - 1))) : 0;
    return {
      status: o.status, label: o.label, deliveryType: o.delivery_type,
      restaurant: { name: r.name, ...from, address: r.address },
      destination: to ? { ...to, address: o.address } : null,
      route, courier: route.length && (o.status === 'DELIVERING' || o.status === 'DELIVERED') ? route[idx] : null,
      progress: Math.round(progress * 100),
      history: o.history,
    };
  }

  addReview(user: User, orderId: number, rating: number, comment: string | null) {
    const o = this.mustFind(orderId);
    if (o.user_id !== user.id) throw new AppError(404, 'Замовлення не знайдено');
    if (o.status !== 'DELIVERED') throw new AppError(400, 'Відгук можна залишити лише після отримання замовлення');
    if (!(rating >= 1 && rating <= 5)) throw new AppError(400, 'Оцінка від 1 до 5');
    if (this.reviews.exists(user.id, orderId)) throw new AppError(409, 'Ви вже залишили відгук на це замовлення');
    this.reviews.create({ user_id: user.id, restaurant_id: o.restaurant_id, order_id: orderId, rating: Math.round(rating), comment: comment?.trim() || null });
  }

  private mustFind(id: number): Order {
    const o = this.orders.findById(id);
    if (!o) throw new AppError(404, 'Замовлення не знайдено');
    return o;
  }
}
