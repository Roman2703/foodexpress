import { Order, OrderStatus } from '../../domain/types';

export type DomainEvent =
  | { type: 'ORDER_CREATED'; order: Order }
  | { type: 'ORDER_STATUS_CHANGED'; order: Order; from: OrderStatus; to: OrderStatus }
  | { type: 'BONUS_EARNED'; userId: number; points: number; orderId: number }
  | { type: 'PROMO_PUBLISHED'; title: string; message: string };

/** GoF: Observer — інтерфейс спостерігача. */
export interface Observer {
  update(event: DomainEvent): void;
}

/**
 * GoF: Observer (Subject) + Singleton.
 * Єдина шина доменних подій. Сервіси публікують події, не знаючи,
 * хто на них реагує (сповіщення, бонуси, SSE-трансляція клієнту) — слабке зв'язування.
 */
export class EventBus {
  private static instance: EventBus | null = null;
  private observers = new Set<Observer>();

  private constructor() {}
  static getInstance(): EventBus {
    if (!EventBus.instance) EventBus.instance = new EventBus();
    return EventBus.instance;
  }

  subscribe(o: Observer): () => void {
    this.observers.add(o);
    return () => this.unsubscribe(o);
  }
  unsubscribe(o: Observer): void { this.observers.delete(o); }

  publish(event: DomainEvent): void {
    for (const o of [...this.observers]) {
      try { o.update(event); } catch (e) { console.error('Observer error', e); }
    }
  }

  get size() { return this.observers.size; }
}
