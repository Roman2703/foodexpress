import { SettingsRepository } from '../repositories';
import { DeliverySettings } from '../patterns/delivery/DeliveryStrategy';

export const DEFAULT_SETTINGS = {
  standardFee: 50,
  expressFee: 99,
  freeDeliveryThreshold: 800,
  minOrderAmount: 150,
  bonusPercent: 5,          // % від суми замовлення нараховується балами
  regularCustomerOrders: 5, // з якої кількості доставлених замовлень клієнт «постійний»
  regularDiscountPercent: 7,
  maxBonusShare: 0.5,       // бонусами можна оплатити не більше 50%
};
export type AppSettings = typeof DEFAULT_SETTINGS;

export class SettingsService {
  constructor(private repo: SettingsRepository) {}

  get(): AppSettings {
    const raw = this.repo.all();
    const s = { ...DEFAULT_SETTINGS };
    for (const k of Object.keys(s) as (keyof AppSettings)[]) if (raw[k] !== undefined) s[k] = Number(raw[k]);
    return s;
  }
  delivery(): DeliverySettings {
    const s = this.get();
    return { standardFee: s.standardFee, expressFee: s.expressFee, freeDeliveryThreshold: s.freeDeliveryThreshold };
  }
  update(patch: Partial<AppSettings>): AppSettings {
    for (const [k, v] of Object.entries(patch)) {
      if (k in DEFAULT_SETTINGS && Number.isFinite(Number(v)) && Number(v) >= 0) this.repo.set(k, String(v));
    }
    return this.get();
  }
}
