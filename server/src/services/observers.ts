import { DomainEvent, EventBus, Observer } from '../patterns/events/EventBus';
import { NotificationRepository, UserRepository, OrderRepository } from '../repositories';
import { stateFromStatus } from '../patterns/order/OrderState';
import { LoyaltyService } from './LoyaltyService';

/** Observer: зберігає сповіщення в БД для «дзвіночка» в кабінеті. */
export class NotificationObserver implements Observer {
  constructor(private repo: NotificationRepository) {}
  update(e: DomainEvent): void {
    switch (e.type) {
      case 'ORDER_CREATED':
        this.repo.create({ user_id: e.order.user_id, type: 'ORDER', title: `Замовлення #${e.order.id} прийняте`,
          message: `Заклад «${e.order.restaurant_name}» отримав ваше замовлення на ${e.order.total} ₴.` });
        break;
      case 'ORDER_STATUS_CHANGED':
        this.repo.create({ user_id: e.order.user_id, type: 'ORDER', title: `Замовлення #${e.order.id}: ${stateFromStatus(e.to).label}`,
          message: statusMessage(e.to) });
        break;
      case 'BONUS_EARNED':
        this.repo.create({ user_id: e.userId, type: 'BONUS', title: `+${e.points} бонусних балів`,
          message: `Нараховано за замовлення #${e.orderId}. 1 бал = 1 ₴ знижки.` });
        break;
      case 'PROMO_PUBLISHED':
        this.repo.createForAllCustomers('PROMO', e.title, e.message);
        break;
    }
  }
}

function statusMessage(s: string): string {
  return ({
    PREPARING: 'Кухня вже готує ваші страви.',
    DELIVERING: 'Кур\'єр забрав замовлення і прямує до вас. Відстежуйте його на карті.',
    READY_FOR_PICKUP: 'Замовлення чекає на вас у закладі.',
    DELIVERED: 'Смачного! Оцініть заклад — це допоможе іншим.',
    CANCELLED: 'Замовлення скасовано. Якщо ви платили онлайн, кошти повернуться на картку.',
  } as Record<string, string>)[s] ?? '';
}

/** Observer: нараховує бонуси після доставки та повертає їх при скасуванні. */
export class BonusObserver implements Observer {
  constructor(private users: UserRepository, private orders: OrderRepository, private loyalty: LoyaltyService, private bus: EventBus) {}
  update(e: DomainEvent): void {
    if (e.type !== 'ORDER_STATUS_CHANGED') return;
    if (e.to === 'DELIVERED') {
      const points = this.loyalty.bonusFor(e.order.total);
      if (points > 0) {
        this.users.addBonus(e.order.user_id, points);
        this.orders.setBonusEarned(e.order.id, points);
        this.bus.publish({ type: 'BONUS_EARNED', userId: e.order.user_id, points, orderId: e.order.id });
      }
    }
    if (e.to === 'CANCELLED' && e.order.bonus_used > 0) this.users.addBonus(e.order.user_id, e.order.bonus_used);
    if (e.to === 'CANCELLED' && e.order.payment_status === 'PAID') this.orders.setPayment(e.order.id, 'REFUNDED', null);
    if (e.to === 'DELIVERED' && e.order.payment_method === 'CASH') this.orders.setPayment(e.order.id, 'PAID', null);
  }
}

/** Observer, що транслює події конкретного замовлення в SSE-потік браузера. */
export class SseOrderObserver implements Observer {
  constructor(private orderId: number, private send: (data: unknown) => void) {}
  update(e: DomainEvent): void {
    if (e.type === 'ORDER_STATUS_CHANGED' && e.order.id === this.orderId) this.send({ status: e.to, from: e.from });
  }
}
