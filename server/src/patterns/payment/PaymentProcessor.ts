import crypto from 'crypto';
import { AppError, PaymentMethodType } from '../../domain/types';

export interface PaymentResult {
  status: 'PAID' | 'PENDING' | 'FAILED';
  transactionId: string | null;
}

/** GoF: Strategy — спосіб оплати. */
export interface PaymentProcessor {
  readonly method: PaymentMethodType;
  pay(amount: number, details: { cardNumber?: string; orderRef: string }): Promise<PaymentResult>;
}

/**
 * Імітація стороннього платіжного SDK з «чужим» інтерфейсом
 * (копійки замість гривень, власний формат відповіді).
 */
export class ThirdPartyPaySDK {
  async charge(req: { amount_cents: number; currency: string; card: string; reference: string }) {
    const ok = !req.card.endsWith('0000'); // тестова картка ****0000 = відмова
    return { ok, txn: ok ? 'tx_' + crypto.randomBytes(6).toString('hex') : null, code: ok ? 'approved' : 'declined' };
  }
}

/**
 * GoF: Adapter. Пристосовує ThirdPartyPaySDK до нашого інтерфейсу PaymentProcessor.
 */
export class OnlinePaymentAdapter implements PaymentProcessor {
  readonly method = 'ONLINE' as const;
  constructor(private sdk: ThirdPartyPaySDK) {}

  async pay(amount: number, details: { cardNumber?: string; orderRef: string }): Promise<PaymentResult> {
    const card = (details.cardNumber ?? '').replace(/\s/g, '');
    if (!/^\d{16}$/.test(card)) throw new AppError(400, 'Невірний номер картки (потрібно 16 цифр)');
    const res = await this.sdk.charge({ amount_cents: Math.round(amount * 100), currency: 'UAH', card, reference: details.orderRef });
    return { status: res.ok ? 'PAID' : 'FAILED', transactionId: res.txn };
  }
}

export class CashOnDeliveryProcessor implements PaymentProcessor {
  readonly method = 'CASH' as const;
  async pay(): Promise<PaymentResult> {
    return { status: 'PENDING', transactionId: null }; // оплата при отриманні
  }
}

/** GoF: Factory Method для процесорів оплати. */
export class PaymentProcessorFactory {
  private sdk = new ThirdPartyPaySDK();
  create(method: PaymentMethodType): PaymentProcessor {
    if (method === 'ONLINE') return new OnlinePaymentAdapter(this.sdk);
    if (method === 'CASH') return new CashOnDeliveryProcessor();
    throw new AppError(400, `Невідомий спосіб оплати: ${method}`);
  }
}
