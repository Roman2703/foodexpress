import { User } from '../domain/types';
import { UserRepository } from '../repositories';
import {
  BasePriceCalculator, BonusPointsDecorator, PremiumFreeDeliveryDecorator,
  PriceBreakdown, PriceCalculator, RegularCustomerDiscountDecorator,
} from '../patterns/pricing/PriceCalculator';
import { SettingsService } from './SettingsService';

/**
 * Програма лояльності. Збирає ланцюжок декораторів ціни
 * відповідно до картки та історії клієнта (GRASP: Information Expert).
 */
export class LoyaltyService {
  constructor(private users: UserRepository, private settings: SettingsService) {}

  isRegularCustomer(user: User): boolean {
    return this.users.countDeliveredOrders(user.id) >= this.settings.get().regularCustomerOrders;
  }

  price(user: User, subtotal: number, deliveryFee: number, bonusRequested: number): PriceBreakdown {
    const s = this.settings.get();
    let calc: PriceCalculator = new BasePriceCalculator(subtotal, deliveryFee);
    if (user.loyalty_card === 'PREMIUM') calc = new PremiumFreeDeliveryDecorator(calc);
    if (this.isRegularCustomer(user)) calc = new RegularCustomerDiscountDecorator(calc, s.regularDiscountPercent);
    if (bonusRequested > 0) calc = new BonusPointsDecorator(calc, user.bonus_points, bonusRequested, s.maxBonusShare);
    return calc.calculate();
  }

  bonusFor(paidAmount: number): number {
    return Math.floor(paidAmount * this.settings.get().bonusPercent / 100);
  }

  status(user: User) {
    const s = this.settings.get();
    const delivered = this.users.countDeliveredOrders(user.id);
    return {
      card: user.loyalty_card,
      bonusPoints: user.bonus_points,
      deliveredOrders: delivered,
      isRegular: delivered >= s.regularCustomerOrders,
      ordersToRegular: Math.max(0, s.regularCustomerOrders - delivered),
      regularDiscountPercent: s.regularDiscountPercent,
      bonusPercent: s.bonusPercent,
    };
  }
}
