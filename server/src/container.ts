import { Database } from './config/Database';
import {
  DishRepository, FavoriteRepository, NotificationRepository, OrderRepository, ReportRepository,
  RestaurantRepository, ReviewRepository, SettingsRepository, UserRepository,
} from './repositories';
import { SettingsService } from './services/SettingsService';
import { LoyaltyService } from './services/LoyaltyService';
import { AuthService } from './services/AuthService';
import { CheckoutFacade } from './services/CheckoutFacade';
import { OrderService } from './services/OrderService';
import { BonusObserver, NotificationObserver } from './services/observers';
import { DeliveryStrategyFactory } from './patterns/delivery/DeliveryStrategyFactory';
import { PaymentProcessorFactory } from './patterns/payment/PaymentProcessor';
import { EventBus } from './patterns/events/EventBus';
import { LegacyGeoRouteAdapter, LegacyGeoRoutingService } from './patterns/tracking/RouteProvider';

/**
 * Composition Root: єдине місце, де створюються та з'єднуються залежності
 * (Dependency Injection вручну, принцип DIP). Решта коду отримує
 * залежності через конструктори і не створює їх сама.
 */
export function createContainer() {
  const db = Database.getInstance().connection;
  const bus = EventBus.getInstance();

  const repos = {
    users: new UserRepository(db),
    restaurants: new RestaurantRepository(db),
    dishes: new DishRepository(db),
    orders: new OrderRepository(db),
    reviews: new ReviewRepository(db),
    favorites: new FavoriteRepository(db),
    notifications: new NotificationRepository(db),
    settings: new SettingsRepository(db),
    reports: new ReportRepository(db),
  };

  const settings = new SettingsService(repos.settings);
  const loyalty = new LoyaltyService(repos.users, settings);
  const auth = new AuthService(repos.users);
  const checkout = new CheckoutFacade(
    repos.restaurants, repos.dishes, repos.orders, repos.users,
    new DeliveryStrategyFactory(() => settings.delivery()),
    new PaymentProcessorFactory(), loyalty, settings, bus,
  );
  const orders = new OrderService(repos.orders, repos.restaurants, repos.reviews,
    new LegacyGeoRouteAdapter(new LegacyGeoRoutingService()), bus);

  // Підписка спостерігачів на доменні події
  if (bus.size === 0) {
    bus.subscribe(new BonusObserver(repos.users, repos.orders, loyalty, bus));
    bus.subscribe(new NotificationObserver(repos.notifications));
  }

  return { db, bus, repos, settings, loyalty, auth, checkout, orders };
}

export type Container = ReturnType<typeof createContainer>;
