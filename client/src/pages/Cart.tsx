import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, money } from '../api/client';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

interface Quote {
  delivery: { fee: number; etaMinutes: number; label: string };
  price: { subtotal: number; deliveryFee: number; discount: number; bonusUsed: number; total: number; notes: string[] };
  bonusToEarn: number;
}

const DELIVERY = [
  { id: 'STANDARD', title: '🚗 Стандартна', hint: 'Безкоштовно від порогу' },
  { id: 'EXPRESS', title: '⚡ Експрес', hint: 'Пріоритетно, швидше' },
  { id: 'PICKUP', title: '🏃 Самовивіз', hint: 'Без оплати доставки' },
];

export default function Cart() {
  const cart = useCart();
  const { user, refresh } = useAuth();
  const nav = useNavigate();
  const [delivery, setDelivery] = useState('STANDARD');
  const [payment, setPayment] = useState('ONLINE');
  const [address, setAddress] = useState(user?.address ?? '');
  const [comment, setComment] = useState('');
  const [card, setCard] = useState('4242 4242 4242 4242');
  const [bonus, setBonus] = useState(0);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user?.address && !address) setAddress(user.address); }, [user]);

  const payload = () => ({
    restaurantId: cart.restaurantId, items: cart.items.map(i => ({ dishId: i.dishId, quantity: i.quantity })),
    deliveryType: delivery, paymentMethod: payment, address, comment, bonusToUse: bonus, cardNumber: card,
  });

  useEffect(() => {
    if (!user || !cart.items.length) return;
    const t = setTimeout(() => api<Quote>('/orders/quote', { body: { ...payload(), address: address || '—' } })
      .then(q => { setQuote(q); setError(''); }).catch(e => { setQuote(null); setError(e.message); }), 250);
    return () => clearTimeout(t);
  }, [user, cart.items, delivery, bonus]);

  if (!cart.items.length) return (
    <div className="container page"><div className="empty"><div className="big">🛒</div><h2>Кошик порожній</h2><Link to="/" className="btn">До закладів</Link></div></div>
  );
  if (!user) return (
    <div className="container page"><div className="empty"><div className="big">🔐</div><h2>Увійдіть, щоб оформити замовлення</h2><Link to="/login?next=/cart" className="btn">Увійти</Link></div></div>
  );

  const submit = async () => {
    setBusy(true); setError('');
    try {
      const order = await api<{ id: number }>('/orders', { body: payload() });
      cart.clear(); await refresh();
      nav(`/orders/${order.id}`);
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="container page">
      <h1>Оформлення замовлення</h1>
      <p className="muted">Заклад: <b>{cart.restaurantName}</b></p>
      <div className="menu-layout" style={{ marginTop: 18 }}>
        <div className="stack">
          <div className="card">
            <h2>Склад замовлення</h2>
            {cart.items.map(i => (
              <div className="dish" key={i.dishId}>
                <div className="dish-img">{i.image}</div>
                <div className="dish-info"><b>{i.name}</b><div className="small muted">{money(i.price)} / шт.</div></div>
                <div className="qty">
                  <button onClick={() => cart.setQty(i.dishId, i.quantity - 1)}>−</button><span>{i.quantity}</span>
                  <button onClick={() => cart.setQty(i.dishId, i.quantity + 1)}>+</button>
                </div>
                <div className="dish-price">{money(i.price * i.quantity)}</div>
              </div>
            ))}
          </div>

          <div className="card">
            <h2>Спосіб доставки</h2>
            <div className="options">
              {DELIVERY.map(d => (
                <button key={d.id} className={`option ${delivery === d.id ? 'active' : ''}`} onClick={() => setDelivery(d.id)}>
                  <b>{d.title}</b><span className="small muted">{d.hint}</span>
                </button>
              ))}
            </div>
            {delivery !== 'PICKUP' && (
              <div style={{ marginTop: 14 }}>
                <label>Адреса доставки</label>
                <input value={address} onChange={e => setAddress(e.target.value)} placeholder="вул. Зелена, 12, кв. 4" />
              </div>
            )}
            <div style={{ marginTop: 12 }}>
              <label>Коментар для закладу / кур'єра</label>
              <textarea rows={2} value={comment} onChange={e => setComment(e.target.value)} placeholder="Напр.: без цибулі, домофон 12" />
            </div>
          </div>

          <div className="card">
            <h2>Оплата</h2>
            <div className="options" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <button className={`option ${payment === 'ONLINE' ? 'active' : ''}`} onClick={() => setPayment('ONLINE')}><b>💳 Онлайн</b><span className="small muted">Карткою зараз</span></button>
              <button className={`option ${payment === 'CASH' ? 'active' : ''}`} onClick={() => setPayment('CASH')}><b>💵 Готівкою</b><span className="small muted">При отриманні</span></button>
            </div>
            {payment === 'ONLINE' && (
              <div style={{ marginTop: 14 }}>
                <label>Номер картки (тестова; картка, що закінчується на 0000, — відмова)</label>
                <input value={card} onChange={e => setCard(e.target.value)} />
              </div>
            )}
          </div>
        </div>

        <div className="card sticky">
          <h2>Підсумок</h2>
          <div className="row" style={{ marginBottom: 12 }}>
            <span className={`tag`}>{user.loyalty_card === 'PREMIUM' ? '👑 Преміум' : 'Стандартна картка'}</span>
            <span className="small muted">Бонусів: <b>{user.bonus_points}</b></span>
          </div>
          {user.bonus_points > 0 && (
            <div style={{ marginBottom: 12 }}>
              <label>Списати бонусів (1 бал = 1 ₴): {bonus}</label>
              <input type="range" min={0} max={user.bonus_points} value={bonus} onChange={e => setBonus(Number(e.target.value))} style={{ padding: 0 }} />
            </div>
          )}
          {quote && (
            <>
              <div className="summary-line"><span>Страви</span><span>{money(quote.price.subtotal)}</span></div>
              <div className="summary-line"><span>Доставка ({quote.delivery.label})</span><span>{money(quote.price.deliveryFee)}</span></div>
              {quote.price.discount > 0 && <div className="summary-line" style={{ color: 'var(--green)' }}><span>Знижка</span><span>−{money(quote.price.discount)}</span></div>}
              {quote.price.bonusUsed > 0 && <div className="summary-line" style={{ color: 'var(--green)' }}><span>Бонуси</span><span>−{money(quote.price.bonusUsed)}</span></div>}
              <div className="summary-total"><span>До сплати</span><span>{money(quote.price.total)}</span></div>
              <div className="small muted" style={{ margin: '8px 0' }}>⏱ Орієнтовно {quote.delivery.etaMinutes} хв · +{quote.bonusToEarn} бонусів після доставки</div>
              {quote.price.notes.map(n => <div key={n} className="small" style={{ color: 'var(--green)' }}>✓ {n}</div>)}
            </>
          )}
          {error && <div className="error" style={{ marginTop: 10 }}>{error}</div>}
          <button className="btn block" style={{ marginTop: 14 }} disabled={busy || !quote} onClick={submit}>
            {busy ? 'Обробка…' : payment === 'ONLINE' ? `Сплатити ${quote ? money(quote.price.total) : ''}` : 'Підтвердити замовлення'}
          </button>
        </div>
      </div>
    </div>
  );
}
