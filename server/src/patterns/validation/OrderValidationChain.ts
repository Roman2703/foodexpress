import { AppError, Dish, Restaurant } from '../../domain/types';
import { OrderDraft } from '../order/OrderBuilder';

export interface ValidationContext {
  draft: OrderDraft;
  restaurant: Restaurant | undefined;
  dishes: Map<number, Dish>;
  minOrderAmount: number;
}

/**
 * GoF: Chain of Responsibility.
 * Кожна ланка перевіряє одне правило і передає контекст далі.
 * Ланки легко додавати/переставляти, не змінюючи CheckoutFacade.
 */
export abstract class ValidationHandler {
  private nextHandler: ValidationHandler | null = null;
  setNext(h: ValidationHandler): ValidationHandler { this.nextHandler = h; return h; }
  handle(ctx: ValidationContext): void {
    this.check(ctx);
    this.nextHandler?.handle(ctx);
  }
  protected abstract check(ctx: ValidationContext): void;
}

export class RestaurantActiveHandler extends ValidationHandler {
  protected check({ restaurant }: ValidationContext) {
    if (!restaurant || !restaurant.is_active) throw new AppError(400, 'Заклад зараз не приймає замовлення');
  }
}

export class DishesAvailableHandler extends ValidationHandler {
  protected check({ draft, dishes }: ValidationContext) {
    for (const item of draft.items) {
      const dish = dishes.get(item.dish_id);
      if (!dish || dish.restaurant_id !== draft.restaurantId) throw new AppError(400, `Страва #${item.dish_id} не належить цьому закладу`);
      if (!dish.is_available) throw new AppError(400, `Страва «${dish.name}» тимчасово недоступна`);
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 50) throw new AppError(400, 'Невірна кількість');
    }
  }
}

export class AddressRequiredHandler extends ValidationHandler {
  protected check({ draft }: ValidationContext) {
    if (draft.deliveryType !== 'PICKUP' && !draft.address?.trim()) throw new AppError(400, 'Вкажіть адресу доставки');
  }
}

export class MinimumAmountHandler extends ValidationHandler {
  protected check({ draft, dishes, minOrderAmount }: ValidationContext) {
    const sum = draft.items.reduce((s, i) => s + (dishes.get(i.dish_id)?.price ?? 0) * i.quantity, 0);
    if (sum < minOrderAmount) throw new AppError(400, `Мінімальна сума замовлення — ${minOrderAmount} ₴`);
  }
}

export function buildOrderValidationChain(): ValidationHandler {
  const head = new RestaurantActiveHandler();
  head.setNext(new DishesAvailableHandler())
    .setNext(new AddressRequiredHandler())
    .setNext(new MinimumAmountHandler());
  return head;
}
