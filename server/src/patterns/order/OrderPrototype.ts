import { DeliveryType, Order, OrderItem, PaymentMethodType } from '../../domain/types';

/**
 * GoF: Prototype.
 * «Повторне замовлення в 1 клік»: нове замовлення створюється клонуванням
 * попереднього (склад, доставка, оплата, адреса) без повторного введення даних.
 * Ідентифікатор, статус, дати та фінансові підсумки НЕ копіюються —
 * вони будуть перераховані за актуальними цінами.
 */
export interface Cloneable<T> { clone(): T }

export class OrderTemplate implements Cloneable<OrderTemplate> {
  constructor(
    public readonly userId: number,
    public readonly restaurantId: number,
    public readonly items: OrderItem[],
    public readonly deliveryType: DeliveryType,
    public readonly paymentMethod: PaymentMethodType,
    public readonly address: string | null,
    public readonly lat: number | null,
    public readonly lng: number | null,
  ) {}

  static fromOrder(order: Order): OrderTemplate {
    return new OrderTemplate(order.user_id, order.restaurant_id, order.items ?? [], order.delivery_type,
      order.payment_method, order.address, order.lat, order.lng);
  }

  clone(): OrderTemplate {
    // глибока копія позицій — зміни у клоні не зачеплять оригінал
    return new OrderTemplate(this.userId, this.restaurantId,
      this.items.map(i => ({ dish_id: i.dish_id, name: i.name, price: i.price, quantity: i.quantity })),
      this.deliveryType, this.paymentMethod, this.address, this.lat, this.lng);
  }
}
