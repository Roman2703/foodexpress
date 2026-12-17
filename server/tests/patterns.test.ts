import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DeliveryStrategyFactory } from '../src/patterns/delivery/DeliveryStrategyFactory';
import { BasePriceCalculator, BonusPointsDecorator, PremiumFreeDeliveryDecorator, RegularCustomerDiscountDecorator } from '../src/patterns/pricing/PriceCalculator';
import { AcceptedState, DeliveredState, stateFromStatus } from '../src/patterns/order/OrderState';
import { OrderBuilder } from '../src/patterns/order/OrderBuilder';
import { OrderTemplate } from '../src/patterns/order/OrderPrototype';
import { EventBus } from '../src/patterns/events/EventBus';
import { buildOrderValidationChain } from '../src/patterns/validation/OrderValidationChain';
import { LegacyGeoRouteAdapter, LegacyGeoRoutingService } from '../src/patterns/tracking/RouteProvider';
import { OnlinePaymentAdapter, ThirdPartyPaySDK } from '../src/patterns/payment/PaymentProcessor';
import { Database } from '../src/config/Database';

const settings = { standardFee: 50, expressFee: 99, freeDeliveryThreshold: 800 };

test('Strategy + Factory: вартість доставки залежить від стратегії', () => {
  const f = new DeliveryStrategyFactory(() => settings);
  assert.equal(f.create('STANDARD').quote(300, 30).fee, 50);
  assert.equal(f.create('STANDARD').quote(900, 30).fee, 0); // безкоштовно від порогу
  assert.equal(f.create('EXPRESS').quote(900, 30).fee, 99);
  assert.equal(f.create('PICKUP').quote(300, 30).fee, 0);
  assert.throws(() => f.create('DRONE' as never));
});

test('Decorator: правила лояльності комбінуються', () => {
  let calc = new BasePriceCalculator(400, 50) as any;
  calc = new PremiumFreeDeliveryDecorator(calc);
  calc = new RegularCustomerDiscountDecorator(calc, 10);
  calc = new BonusPointsDecorator(calc, 1000, 100, 0.5);
  const r = calc.calculate();
  assert.equal(r.deliveryFee, 0);
  assert.equal(r.discount, 40);
  assert.equal(r.bonusUsed, 100);
  assert.equal(r.total, 260);
  assert.equal(r.notes.length, 3);
});

test('Decorator: бонусами не можна оплатити більше 50%', () => {
  const r = new BonusPointsDecorator(new BasePriceCalculator(200, 0), 500, 500, 0.5).calculate();
  assert.equal(r.bonusUsed, 100);
});

test('State: допустимі та заборонені переходи', () => {
  let s = new AcceptedState() as any;
  s = s.next('STANDARD'); assert.equal(s.status, 'PREPARING');
  s = s.next('STANDARD'); assert.equal(s.status, 'DELIVERING');
  assert.throws(() => s.cancel());
  s = s.next('STANDARD'); assert.equal(s.status, 'DELIVERED');
  assert.ok(s.isFinal);
  assert.throws(() => new DeliveredState().next('STANDARD'));
  assert.equal(stateFromStatus('PREPARING').next('PICKUP').status, 'READY_FOR_PICKUP');
});

test('Builder: зливає однакові позиції та перевіряє обов\'язкові поля', () => {
  const b = new OrderBuilder().forUser(1).fromRestaurant(2).withDelivery('PICKUP').payWith('CASH')
    .addItem({ dish_id: 5, name: 'A', price: 100, quantity: 1 })
    .addItem({ dish_id: 5, name: 'A', price: 100, quantity: 2 });
  assert.equal(b.build().items[0].quantity, 3);
  assert.equal(b.subtotal, 300);
  assert.throws(() => new OrderBuilder().forUser(1).build(), /заклад/);
});

test('Prototype: клон незалежний від оригіналу', () => {
  const t = new OrderTemplate(1, 2, [{ dish_id: 1, name: 'A', price: 10, quantity: 1 }], 'STANDARD', 'CASH', 'addr', 1, 2);
  const c = t.clone();
  c.items[0].quantity = 99;
  assert.equal(t.items[0].quantity, 1);
  assert.notEqual(c, t);
});

test('Singleton: EventBus та Database мають єдиний екземпляр', () => {
  assert.equal(EventBus.getInstance(), EventBus.getInstance());
  Database.resetForTests();
  const a = Database.getInstance(':memory:'); const b = Database.getInstance(':memory:');
  assert.equal(a, b);
  Database.resetForTests();
});

test('Observer: усі підписники отримують подію, відписка працює', () => {
  const bus = EventBus.getInstance(); const got: string[] = [];
  const off1 = bus.subscribe({ update: e => got.push('a:' + e.type) });
  const off2 = bus.subscribe({ update: e => got.push('b:' + e.type) });
  bus.publish({ type: 'PROMO_PUBLISHED', title: 't', message: 'm' });
  off1(); bus.publish({ type: 'PROMO_PUBLISHED', title: 't', message: 'm' }); off2();
  assert.deepEqual(got, ['a:PROMO_PUBLISHED', 'b:PROMO_PUBLISHED', 'b:PROMO_PUBLISHED']);
});

test('Chain of Responsibility: зупиняється на першому порушенні', () => {
  const chain = buildOrderValidationChain();
  const draft = new OrderBuilder().forUser(1).fromRestaurant(1).withDelivery('STANDARD').payWith('CASH')
    .addItem({ dish_id: 1, name: 'A', price: 100, quantity: 1 }).build();
  const dishes = new Map([[1, { id: 1, restaurant_id: 1, name: 'A', price: 100, is_available: 1 } as any]]);
  const restaurant = { is_active: 1 } as any;
  assert.throws(() => chain.handle({ draft, restaurant, dishes, minOrderAmount: 0 }), /адресу/);
  draft.address = 'вул. Тестова, 1';
  assert.throws(() => chain.handle({ draft, restaurant, dishes, minOrderAmount: 150 }), /Мінімальна/);
  assert.doesNotThrow(() => chain.handle({ draft, restaurant, dishes, minOrderAmount: 50 }));
});

test('Adapter: маршрут у форматі GeoPoint, від старту до фінішу', () => {
  const route = new LegacyGeoRouteAdapter(new LegacyGeoRoutingService(), 20).buildRoute({ lat: 1, lng: 2 }, { lat: 3, lng: 4 });
  assert.deepEqual(route[0], { lat: 1, lng: 2 });
  assert.deepEqual(route.at(-1), { lat: 3, lng: 4 });
});

test('Adapter: платіжний SDK (тестова картка ****0000 відхиляється)', async () => {
  const p = new OnlinePaymentAdapter(new ThirdPartyPaySDK());
  assert.equal((await p.pay(100, { cardNumber: '4242 4242 4242 4242', orderRef: 'x' })).status, 'PAID');
  assert.equal((await p.pay(100, { cardNumber: '4242424242420000', orderRef: 'x' })).status, 'FAILED');
  await assert.rejects(p.pay(100, { cardNumber: '123', orderRef: 'x' }));
});
