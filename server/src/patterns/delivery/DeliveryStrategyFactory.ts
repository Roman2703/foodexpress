import { DeliveryType, AppError } from '../../domain/types';
import { DeliverySettings, DeliveryStrategy, ExpressDelivery, PickupDelivery, StandardDelivery } from './DeliveryStrategy';

/**
 * GoF: Factory Method.
 * Клієнтський код (CheckoutFacade) не знає конкретних класів доставки —
 * отримує стратегію за типом. Новий тип доставки = новий клас + рядок тут (OCP).
 */
export class DeliveryStrategyFactory {
  constructor(private getSettings: () => DeliverySettings) {}

  create(type: DeliveryType): DeliveryStrategy {
    const s = this.getSettings();
    switch (type) {
      case 'STANDARD': return new StandardDelivery(s);
      case 'EXPRESS': return new ExpressDelivery(s);
      case 'PICKUP': return new PickupDelivery();
      default: throw new AppError(400, `Невідомий спосіб доставки: ${type}`);
    }
  }
}
