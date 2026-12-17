import { DeliveryType } from '../../domain/types';

export interface DeliverySettings {
  standardFee: number;
  expressFee: number;
  freeDeliveryThreshold: number;
}

export interface DeliveryQuote {
  fee: number;
  etaMinutes: number;
  requiresAddress: boolean;
  label: string;
}

/**
 * GoF: Strategy. Спільний інтерфейс для способів доставки.
 * Кожна стратегія сама рахує вартість і орієнтовний час.
 */
export interface DeliveryStrategy {
  readonly type: DeliveryType;
  quote(subtotal: number, restaurantPrepMinutes: number): DeliveryQuote;
}

export class StandardDelivery implements DeliveryStrategy {
  readonly type = 'STANDARD' as const;
  constructor(private settings: DeliverySettings) {}
  quote(subtotal: number, prep: number): DeliveryQuote {
    const fee = subtotal >= this.settings.freeDeliveryThreshold ? 0 : this.settings.standardFee;
    return { fee, etaMinutes: prep + 20, requiresAddress: true, label: 'Стандартна' };
  }
}

export class ExpressDelivery implements DeliveryStrategy {
  readonly type = 'EXPRESS' as const;
  constructor(private settings: DeliverySettings) {}
  quote(_subtotal: number, prep: number): DeliveryQuote {
    // Експрес завжди платний: пріоритетне приготування + окремий кур'єр
    return { fee: this.settings.expressFee, etaMinutes: Math.max(15, Math.round(prep * 0.6) + 10), requiresAddress: true, label: 'Експрес' };
  }
}

export class PickupDelivery implements DeliveryStrategy {
  readonly type = 'PICKUP' as const;
  quote(_subtotal: number, prep: number): DeliveryQuote {
    return { fee: 0, etaMinutes: prep, requiresAddress: false, label: 'Самовивіз' };
  }
}
