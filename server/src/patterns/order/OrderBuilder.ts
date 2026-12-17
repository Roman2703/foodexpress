import { AppError, DeliveryType, OrderItem, PaymentMethodType } from '../../domain/types';

export interface OrderDraft {
  userId: number;
  restaurantId: number;
  items: OrderItem[];
  deliveryType: DeliveryType;
  paymentMethod: PaymentMethodType;
  address: string | null;
  lat: number | null;
  lng: number | null;
  comment: string | null;
  bonusToUse: number;
}

/**
 * GoF: Builder.
 * Замовлення має багато необов'язкових параметрів (адреса, коментар, бонуси...).
 * Будівельник збирає їх покроково і перевіряє цілісність у build().
 */
export class OrderBuilder {
  private draft: Partial<OrderDraft> = { items: [], comment: null, bonusToUse: 0, address: null, lat: null, lng: null };

  forUser(userId: number) { this.draft.userId = userId; return this; }
  fromRestaurant(restaurantId: number) { this.draft.restaurantId = restaurantId; return this; }
  addItem(item: OrderItem) {
    const existing = this.draft.items!.find(i => i.dish_id === item.dish_id);
    if (existing) existing.quantity += item.quantity; else this.draft.items!.push({ ...item });
    return this;
  }
  withDelivery(type: DeliveryType) { this.draft.deliveryType = type; return this; }
  payWith(method: PaymentMethodType) { this.draft.paymentMethod = method; return this; }
  deliverTo(address: string | null, lat?: number | null, lng?: number | null) {
    this.draft.address = address; this.draft.lat = lat ?? null; this.draft.lng = lng ?? null; return this;
  }
  withComment(comment?: string | null) { this.draft.comment = comment?.trim() || null; return this; }
  useBonus(points: number) { this.draft.bonusToUse = Math.max(0, Math.floor(points || 0)); return this; }

  build(): OrderDraft {
    const d = this.draft;
    if (!d.userId) throw new AppError(400, 'Не вказано користувача');
    if (!d.restaurantId) throw new AppError(400, 'Не вказано заклад');
    if (!d.items || d.items.length === 0) throw new AppError(400, 'Кошик порожній');
    if (!d.deliveryType) throw new AppError(400, 'Не обрано спосіб доставки');
    if (!d.paymentMethod) throw new AppError(400, 'Не обрано спосіб оплати');
    return d as OrderDraft;
  }

  get subtotal(): number {
    return this.draft.items!.reduce((s, i) => s + i.price * i.quantity, 0);
  }
}
