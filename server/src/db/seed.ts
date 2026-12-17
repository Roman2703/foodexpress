import bcrypt from 'bcryptjs';
import type { Container } from '../container';

type D = [name: string, category: string, price: number, image: string, description: string];
const RESTAURANTS: { name: string; cuisine: string; image: string; description: string; address: string; lat: number; lng: number; time: number; dishes: D[] }[] = [
  { name: 'Піцерія «Наполі»', cuisine: 'Італійська', image: '🍕', description: 'Неаполітанська піца з дров\'яної печі та домашня паста.', address: 'вул. Друкарська, 5', lat: 49.8420, lng: 24.0330, time: 35, dishes: [
    ['Маргарита', 'Піца', 189, '🍕', 'Томати San Marzano, моцарела фіор ді латте, базилік'],
    ['Пепероні', 'Піца', 229, '🍕', 'Гостра салямі пепероні, моцарела, томатний соус'],
    ['Чотири сири', 'Піца', 259, '🧀', 'Моцарела, горгонзола, пармезан, дор блю'],
    ['Карбонара', 'Паста', 215, '🍝', 'Спагеті, гуанчале, жовток, пекоріно'],
    ['Тірамісу', 'Десерти', 120, '🍰', 'Класичний десерт з маскарпоне'],
  ] },
  { name: 'Суші «Сакура»', cuisine: 'Японська', image: '🍣', description: 'Роли, суші та боули зі свіжого лосося.', address: 'пр. Свободи, 22', lat: 49.8435, lng: 24.0262, time: 45, dishes: [
    ['Філадельфія', 'Роли', 289, '🍣', 'Лосось, вершковий сир, огірок'],
    ['Каліфорнія', 'Роли', 249, '🍣', 'Краб, авокадо, ікра масаго'],
    ['Рамен з куркою', 'Супи', 199, '🍜', 'Насичений бульйон, локшина, яйце'],
    ['Поке з лососем', 'Боули', 265, '🥗', 'Рис, лосось, едамаме, манго'],
    ['Місо-суп', 'Супи', 89, '🥣', 'Тофу, вакаме, зелена цибуля'],
  ] },
  { name: 'Галицька кухня', cuisine: 'Українська', image: '🥟', description: 'Вареники, борщ і деруни за бабусиними рецептами.', address: 'пл. Ринок, 14', lat: 49.8418, lng: 24.0316, time: 30, dishes: [
    ['Борщ з пампушками', 'Перші страви', 135, '🍲', 'Червоний борщ, сметана, часникові пампушки'],
    ['Вареники з картоплею', 'Основні', 119, '🥟', 'Зі шкварками та смаженою цибулею'],
    ['Деруни зі сметаною', 'Основні', 125, '🥔', 'Хрусткі картопляні деруни'],
    ['Банош з бринзою', 'Основні', 159, '🧀', 'Кукурудзяна каша, бринза, шкварки'],
    ['Сирник по-львівськи', 'Десерти', 95, '🍰', 'З родзинками та глазур\'ю'],
  ] },
  { name: 'Burger Lab', cuisine: 'Американська', image: '🍔', description: 'Смеш-бургери, картопля фрі та молочні коктейлі.', address: 'вул. Городоцька, 48', lat: 49.8380, lng: 24.0140, time: 25, dishes: [
    ['Класичний бургер', 'Бургери', 179, '🍔', 'Яловичина, чедер, соління, фірмовий соус'],
    ['Дабл смеш', 'Бургери', 239, '🍔', 'Дві котлети, подвійний чедер'],
    ['Картопля фрі', 'Закуски', 69, '🍟', 'З морською сіллю'],
    ['Курячі крильця BBQ', 'Закуски', 159, '🍗', '8 шт., соус барбекю'],
    ['Шоколадний шейк', 'Напої', 95, '🥤', 'Морозиво, какао, вершки'],
  ] },
  { name: 'Сад Грузії', cuisine: 'Грузинська', image: '🫓', description: 'Хачапурі, хінкалі та шашлик на вугіллі.', address: 'вул. Личаківська, 30', lat: 49.8395, lng: 24.0470, time: 50, dishes: [
    ['Хачапурі по-аджарськи', 'Випічка', 195, '🫓', 'Сир сулугуні, яйце, вершкове масло'],
    ['Хінкалі (5 шт.)', 'Основні', 175, '🥟', 'Свинина та яловичина, бульйон усередині'],
    ['Шашлик зі свинини', 'Гриль', 245, '🍢', 'З цибулею та соусом ткемалі'],
    ['Пхалі асорті', 'Закуски', 139, '🥬', 'Шпинат, буряк, горіхи'],
  ] },
  { name: 'Green Bowl', cuisine: 'Здорова їжа', image: '🥗', description: 'Салати, боули та смузі без цукру.', address: 'вул. Стрийська, 70', lat: 49.8180, lng: 24.0230, time: 40, dishes: [
    ['Цезар з куркою', 'Салати', 175, '🥗', 'Романо, курка гриль, пармезан'],
    ['Боул з кіноа', 'Боули', 189, '🥙', 'Кіноа, нут, авокадо, хумус'],
    ['Смузі ягідний', 'Напої', 85, '🍓', 'Полуниця, лохина, банан'],
    ['Гранола з йогуртом', 'Сніданки', 109, '🥣', 'Грецький йогурт, мед, ягоди'],
  ] },
];

export async function seedIfEmpty(c: Container): Promise<void> {
  const count = (c.db.prepare('SELECT COUNT(*) n FROM users').get() as { n: number }).n;
  if (count > 0) return;
  seed(c);
  await seedDemoOrders(c);
  console.log('База даних заповнена демонстраційними даними');
}

/** Демо-історія замовлень, створена через ті самі сервіси, що й реальні (бонуси, сповіщення, відгуки). */
export async function seedDemoOrders(c: Container): Promise<void> {
  const demo = c.repos.users.findByEmail('demo@food.ua')!;
  const prem = c.repos.users.findByEmail('premium@food.ua')!;
  const plan: [user: typeof demo, rest: number, items: [number, number][], delivery: 'STANDARD' | 'EXPRESS' | 'PICKUP', final: string, rating?: number, comment?: string][] = [
    [demo, 1, [[1, 1], [4, 1]], 'STANDARD', 'DELIVERED', 5, 'Піца гаряча, кур\'єр ввічливий!'],
    [demo, 3, [[11, 2], [12, 1]], 'EXPRESS', 'DELIVERED', 5, 'Борщ як удома'],
    [demo, 2, [[6, 2]], 'STANDARD', 'DELIVERED', 4, 'Смачно, але трохи довго'],
    [prem, 4, [[16, 2], [18, 2]], 'STANDARD', 'DELIVERED', 5, 'Найкращі бургери у Львові'],
    [prem, 5, [[21, 1], [22, 1]], 'PICKUP', 'DELIVERED', 4],
    [demo, 1, [[2, 1], [5, 2]], 'STANDARD', 'CANCELLED'],
    [prem, 2, [[6, 1], [9, 1]], 'EXPRESS', 'PREPARING'],
  ];
  c.repos.favorites.toggle(demo.id, 1);
  c.repos.favorites.toggle(demo.id, 3);
  for (const [user, rest, items, delivery, final, rating, comment] of plan) {
    const fresh = c.repos.users.findById(user.id)!;
    const order = await c.checkout.placeOrder(fresh, { restaurantId: rest, items: items.map(([dishId, quantity]) => ({ dishId, quantity })),
      deliveryType: delivery, paymentMethod: 'ONLINE', cardNumber: '4242424242424242' });
    if (final === 'CANCELLED') { c.orders.cancel(fresh, order.id); continue; }
    let cur = order;
    while (cur.status !== final) cur = c.orders.advance(cur.id);
    if (rating) c.orders.addReview(fresh, order.id, rating, comment ?? null);
  }
}

export function seed(c: Container): void {
  const { db, repos } = c;
  db.transaction(() => {
    repos.users.create({ name: 'Адміністратор', email: 'admin@food.ua', password_hash: bcrypt.hashSync('admin123', 10), role: 'ADMIN' });
    const demo = repos.users.create({ name: 'Олена Коваль', email: 'demo@food.ua', password_hash: bcrypt.hashSync('demo123', 10),
      phone: '+380 67 123 45 67', address: 'вул. Зелена, 12, кв. 4' });
    repos.users.updateProfile(demo, { name: 'Олена Коваль', phone: '+380 67 123 45 67', address: 'вул. Зелена, 12, кв. 4', lat: 49.8295, lng: 24.0445 });
    const prem = repos.users.create({ name: 'Андрій Мельник', email: 'premium@food.ua', password_hash: bcrypt.hashSync('demo123', 10),
      phone: '+380 50 765 43 21', address: 'вул. Наукова, 7' });
    repos.users.updateProfile(prem, { name: 'Андрій Мельник', phone: '+380 50 765 43 21', address: 'вул. Наукова, 7', lat: 49.8150, lng: 24.0050 });
    repos.users.setLoyaltyCard(prem, 'PREMIUM');
    repos.users.addBonus(prem, 120);

    for (const r of RESTAURANTS) {
      const rid = repos.restaurants.create({ name: r.name, description: r.description, cuisine: r.cuisine, image: r.image,
        address: r.address, lat: r.lat, lng: r.lng, delivery_time_min: r.time, is_active: 1 });
      for (const [name, category, price, image, description] of r.dishes)
        repos.dishes.create({ restaurant_id: rid, name, category, price, image, description, is_available: 1 });
    }
  })();
}

// Запуск як скрипт: npm run seed (очищає й перезаповнює БД)
if (require.main === module) {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createContainer } = require('../container');
  const c: Container = createContainer();
  for (const t of ['reviews', 'favorites', 'notifications', 'order_status_history', 'order_items', 'orders', 'dishes', 'restaurants', 'users', 'settings'])
    c.db.prepare(`DELETE FROM ${t}`).run();
  c.db.prepare(`DELETE FROM sqlite_sequence`).run();
  seed(c);
  seedDemoOrders(c).then(() => console.log('Готово: БД перезаповнена.'));
}
