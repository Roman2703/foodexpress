/**
 * GoF: Decorator.
 * Базовий розрахунок ціни «обгортається» декораторами програми лояльності.
 * Кожен декоратор додає одне правило і записує пояснення (breakdown),
 * тому правила можна комбінувати в будь-якому порядку і наборі.
 */
export interface PriceBreakdown {
  subtotal: number;
  deliveryFee: number;
  discount: number;
  bonusUsed: number;
  total: number;
  notes: string[];
}

export interface PriceCalculator {
  calculate(): PriceBreakdown;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export class BasePriceCalculator implements PriceCalculator {
  constructor(private subtotal: number, private deliveryFee: number) {}
  calculate(): PriceBreakdown {
    return {
      subtotal: round2(this.subtotal),
      deliveryFee: round2(this.deliveryFee),
      discount: 0,
      bonusUsed: 0,
      total: round2(this.subtotal + this.deliveryFee),
      notes: [],
    };
  }
}

export abstract class PriceDecorator implements PriceCalculator {
  constructor(protected inner: PriceCalculator) {}
  abstract calculate(): PriceBreakdown;
  protected recalc(b: PriceBreakdown): PriceBreakdown {
    b.total = round2(Math.max(0, b.subtotal + b.deliveryFee - b.discount - b.bonusUsed));
    return b;
  }
}

/** Преміум-картка: безкоштовна доставка. */
export class PremiumFreeDeliveryDecorator extends PriceDecorator {
  calculate(): PriceBreakdown {
    const b = this.inner.calculate();
    if (b.deliveryFee > 0) {
      b.notes.push(`Преміум-картка: безкоштовна доставка (−${b.deliveryFee} ₴)`);
      b.deliveryFee = 0;
    }
    return this.recalc(b);
  }
}

/** Постійний клієнт: % знижки на страви. */
export class RegularCustomerDiscountDecorator extends PriceDecorator {
  constructor(inner: PriceCalculator, private percent: number) { super(inner); }
  calculate(): PriceBreakdown {
    const b = this.inner.calculate();
    const d = round2(b.subtotal * this.percent / 100);
    b.discount = round2(b.discount + d);
    b.notes.push(`Знижка постійного клієнта ${this.percent}% (−${d} ₴)`);
    return this.recalc(b);
  }
}

/** Списання бонусних балів (1 бал = 1 ₴, не більше maxShare від суми). */
export class BonusPointsDecorator extends PriceDecorator {
  constructor(inner: PriceCalculator, private available: number, private requested: number, private maxShare = 0.5) { super(inner); }
  calculate(): PriceBreakdown {
    const b = this.inner.calculate();
    const payable = b.subtotal + b.deliveryFee - b.discount;
    const use = Math.floor(Math.min(this.available, this.requested, payable * this.maxShare));
    if (use > 0) {
      b.bonusUsed = use;
      b.notes.push(`Списано бонусів: ${use}`);
    }
    return this.recalc(b);
  }
}
