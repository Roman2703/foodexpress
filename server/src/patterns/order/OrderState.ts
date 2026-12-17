import { AppError, DeliveryType, OrderStatus } from '../../domain/types';

/**
 * GoF: State.
 * Поведінка замовлення (які переходи дозволені) залежить від поточного стану.
 * Замість розлогих switch/if у сервісі — окремий клас на кожен стан.
 */
export interface OrderState {
  readonly status: OrderStatus;
  readonly label: string;
  next(deliveryType: DeliveryType): OrderState;
  cancel(): OrderState;
  readonly isFinal: boolean;
}

abstract class BaseState implements OrderState {
  abstract readonly status: OrderStatus;
  abstract readonly label: string;
  readonly isFinal: boolean = false;
  next(_d: DeliveryType): OrderState {
    throw new AppError(409, `Замовлення у стані «${this.label}» не можна просунути далі`);
  }
  cancel(): OrderState {
    throw new AppError(409, `Замовлення у стані «${this.label}» не можна скасувати`);
  }
}

export class AcceptedState extends BaseState {
  readonly status = 'ACCEPTED' as const;
  readonly label = 'Прийняте';
  next(): OrderState { return new PreparingState(); }
  cancel(): OrderState { return new CancelledState(); }
}

export class PreparingState extends BaseState {
  readonly status = 'PREPARING' as const;
  readonly label = 'Готується';
  next(d: DeliveryType): OrderState { return d === 'PICKUP' ? new ReadyForPickupState() : new DeliveringState(); }
  cancel(): OrderState { return new CancelledState(); }
}

export class DeliveringState extends BaseState {
  readonly status = 'DELIVERING' as const;
  readonly label = 'Доставляється';
  next(): OrderState { return new DeliveredState(); }
}

export class ReadyForPickupState extends BaseState {
  readonly status = 'READY_FOR_PICKUP' as const;
  readonly label = 'Готове до видачі';
  next(): OrderState { return new DeliveredState(); }
}

export class DeliveredState extends BaseState {
  readonly status = 'DELIVERED' as const;
  readonly label = 'Доставлено';
  readonly isFinal = true;
}

export class CancelledState extends BaseState {
  readonly status = 'CANCELLED' as const;
  readonly label = 'Скасоване';
  readonly isFinal = true;
}

export function stateFromStatus(status: OrderStatus): OrderState {
  switch (status) {
    case 'ACCEPTED': return new AcceptedState();
    case 'PREPARING': return new PreparingState();
    case 'DELIVERING': return new DeliveringState();
    case 'READY_FOR_PICKUP': return new ReadyForPickupState();
    case 'DELIVERED': return new DeliveredState();
    case 'CANCELLED': return new CancelledState();
  }
}
