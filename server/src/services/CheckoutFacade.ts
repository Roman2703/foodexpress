import { AppError, DeliveryType, OrderItem, PaymentMethodType, User } from '../domain/types';
import { DishRepository, OrderRepository, RestaurantRepository, UserRepository } from '../repositories';
import { DeliveryStrategyFactory } from '../patterns/delivery/DeliveryStrategyFactory';
import { PaymentProcessorFactory } from '../patterns/payment/PaymentProcessor';
import { OrderBuilder, OrderDraft } from '../patterns/order/OrderBuilder';
import { OrderTemplate } from '../patterns/order/OrderPrototype';
import { buildOrderValidationChain } from '../patterns/validation/OrderValidationChain';
import { EventBus } from '../patterns/events/EventBus';
import { LoyaltyService } from './LoyaltyService';
import { SettingsService } from './SettingsService';

export interface CheckoutInput {
  restaurantId: number;
  items: { dishId: number; quantity: number }[];
  deliveryType: DeliveryType;
  paymentMethod: PaymentMethodType;
  address?: string; lat?: number; lng?: number;
  comment?: string;
  bonusToUse?: number;
  cardNumber?: string;
}

/**
 * GoF: Facade.
 * Один простий метод placeOrder() приховує взаємодію десятка підсистем:
 * Builder → Chain of Responsibility → Strategy (доставка) → Decorator (ціна)
 * → Adapter/Strategy (оплата) → репозиторій (транзакція) → Observer (події).
 * Контролер не знає про жодну з них (GRASP: Controller, Low Coupling).
 */
export class CheckoutFacade {
  private validation = buildOrderValidationChain();

  constructor(
    private restaurants: RestaurantRepository,
    private dishes: DishRepository,
    private orders: OrderRepository,
    private users: UserRepository,
    private deliveryFactory: DeliveryStrategyFactory,
    private paymentFactory: PaymentProcessorFactory,
    private loyalty: LoyaltyService,
    private settings: SettingsService,
    private bus: EventBus,
  ) {}

  /** Попередній розрахунок для сторінки кошика (без створення замовлення). */
  quote(user: User, input: CheckoutInput) {
    const { draft } = this.prepare(user, input);
    return this.calculate(user, draft);
  }

  async placeOrder(user: User, input: CheckoutInput) {
    const { draft } = this.prepare(user, input);
    const calc = this.calculate(user, draft);

    const processor = this.paymentFactory.create(draft.paymentMethod);
    const payment = await processor.pay(calc.price.total, { cardNumber: input.cardNumber, orderRef: `u${user.id}-${Date.now()}` });
    if (payment.status === 'FAILED') throw new AppError(402, 'Оплату відхилено банком. Спробуйте іншу картку.');

    const orderId = this.orders.transaction(() => {
      const id = this.orders.insert({
        user_id: user.id, restaurant_id: draft.restaurantId, status: 'ACCEPTED',
        delivery_type: draft.deliveryType, payment_method: draft.paymentMethod,
        payment_status: payment.status, payment_tx: payment.transactionId,
        subtotal: calc.price.subtotal, delivery_fee: calc.price.deliveryFee, discount: calc.price.discount,
        bonus_used: calc.price.bonusUsed, bonus_earned: 0, total: calc.price.total,
        address: draft.deliveryType === 'PICKUP' ? null : draft.address, lat: draft.lat, lng: draft.lng,
        comment: draft.comment, eta_minutes: calc.delivery.etaMinutes,
      }, draft.items);
      if (calc.price.bonusUsed > 0) this.users.addBonus(user.id, -calc.price.bonusUsed);
      return id;
    });

    const order = this.orders.findById(orderId)!;
    this.bus.publish({ type: 'ORDER_CREATED', order });
    return order;
  }

  /** «Повторити замовлення в 1 клік» — Prototype + той самий конвеєр оформлення. */
  async reorder(user: User, orderId: number, cardNumber?: string) {
    const original = this.orders.findById(orderId);
    if (!original || original.user_id !== user.id) throw new AppError(404, 'Замовлення не знайдено');
    const copy = OrderTemplate.fromOrder(original).clone();
    return this.placeOrder(user, {
      restaurantId: copy.restaurantId,
      items: copy.items.map(i => ({ dishId: i.dish_id, quantity: i.quantity })),
      deliveryType: copy.deliveryType,
      paymentMethod: cardNumber || copy.paymentMethod === 'CASH' ? copy.paymentMethod : 'CASH',
      address: copy.address ?? undefined, lat: copy.lat ?? undefined, lng: copy.lng ?? undefined,
      cardNumber,
    });
  }

  private prepare(user: User, input: CheckoutInput) {
    if (!Array.isArray(input.items)) throw new AppError(400, 'Кошик порожній');
    const restaurant = this.restaurants.findById(Number(input.restaurantId));
    const dishes = this.dishes.findByIds(input.items.map(i => Number(i.dishId)));

    const builder = new OrderBuilder()
      .forUser(user.id)
      .fromRestaurant(Number(input.restaurantId))
      .withDelivery(input.deliveryType)
      .payWith(input.paymentMethod)
      .deliverTo(input.address ?? user.address, input.lat ?? user.lat, input.lng ?? user.lng)
      .withComment(input.comment)
      .useBonus(input.bonusToUse ?? 0);
    for (const i of input.items) {
      const dish = dishes.get(Number(i.dishId));
      builder.addItem({ dish_id: Number(i.dishId), name: dish?.name ?? '?', price: dish?.price ?? 0, quantity: Number(i.quantity) });
    }
    const draft = builder.build();
    this.validation.handle({ draft, restaurant, dishes, minOrderAmount: this.settings.get().minOrderAmount });
    return { draft, restaurant: restaurant! };
  }

  private calculate(user: User, draft: OrderDraft) {
    const restaurant = this.restaurants.findById(draft.restaurantId)!;
    const subtotal = draft.items.reduce((s, i: OrderItem) => s + i.price * i.quantity, 0);
    const delivery = this.deliveryFactory.create(draft.deliveryType).quote(subtotal, restaurant.delivery_time_min);
    const price = this.loyalty.price(user, subtotal, delivery.fee, draft.bonusToUse);
    return { delivery, price, bonusToEarn: this.loyalty.bonusFor(price.total) };
  }
}
