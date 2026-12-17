import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, DELIVERY_LABELS, fmtDate, money, PAYMENT_LABELS, STATUS_LABELS, tokenStore } from '../api/client';
import CourierMap from '../components/CourierMap';

interface Tracking {
  status: string; deliveryType: string; progress: number;
  restaurant: { name: string; lat: number; lng: number; address: string };
  destination: { lat: number; lng: number; address: string | null } | null;
  route: { lat: number; lng: number }[]; courier: { lat: number; lng: number } | null;
  history: { status: string; changed_at: string }[];
}
interface Order {
  id: number; status: string; restaurant_name: string; subtotal: number; delivery_fee: number; discount: number; bonus_used: number;
  total: number; delivery_type: string; payment_method: string; payment_status: string; address: string | null; eta_minutes: number;
  comment: string | null; items: { name: string; quantity: number; price: number }[];
}

export default function OrderTracking() {
  const { id } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [t, setT] = useState<Tracking | null>(null);
  const [err, setErr] = useState('');

  const load = () => Promise.all([api<Order>(`/orders/${id}`).then(setOrder), api<Tracking>(`/orders/${id}/tracking`).then(setT)]).catch(e => setErr(e.message));

  useEffect(() => {
    load();
    // Observer на клієнті: Server-Sent Events миттєво повідомляють про зміну статусу
    const es = new EventSource(`/api/orders/${id}/stream?token=${tokenStore.get()}`);
    es.onmessage = () => load();
    const poll = setInterval(load, 4000); // рух кур'єра
    return () => { es.close(); clearInterval(poll); };
  }, [id]);

  const cancel = async () => { try { await api(`/orders/${id}/cancel`, { method: 'POST' }); load(); } catch (e: any) { setErr(e.message); } };

  if (err) return <div className="container page"><div className="error">{err}</div></div>;
  if (!order || !t) return <div className="container page muted">Завантаження…</div>;

  const steps = order.delivery_type === 'PICKUP'
    ? ['ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'DELIVERED']
    : ['ACCEPTED', 'PREPARING', 'DELIVERING', 'DELIVERED'];
  const icons: Record<string, string> = { ACCEPTED: '✓', PREPARING: '👨‍🍳', DELIVERING: '🛵', READY_FOR_PICKUP: '🛍️', DELIVERED: '🏁' };
  const reached = new Set(t.history.map(h => h.status));

  return (
    <div className="container page">
      <Link to="/orders" className="muted small">← Мої замовлення</Link>
      <div className="row between" style={{ margin: '10px 0 4px' }}>
        <h1>Замовлення #{order.id}</h1>
        <span className={`status ${order.status}`} style={{ fontSize: 14 }}>{STATUS_LABELS[order.status]}</span>
      </div>
      <p className="muted">{order.restaurant_name} · {DELIVERY_LABELS[order.delivery_type]} · орієнтовно {order.eta_minutes} хв</p>

      {order.status !== 'CANCELLED' && (
        <div className="card" style={{ margin: '16px 0' }}>
          <div className="timeline">
            {steps.map(s => (
              <div key={s} className={`step ${reached.has(s) ? 'done' : ''}`}>
                <div className="dot">{icons[s]}</div>{STATUS_LABELS[s]}
                <div className="small muted">{t.history.find(h => h.status === s) ? fmtDate(t.history.find(h => h.status === s)!.changed_at) : ''}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="menu-layout">
        <div className="card">
          <div className="row between"><h2>Маршрут кур'єра</h2>
            {order.status === 'DELIVERING' && <span className="small muted">Пройдено {t.progress}%</span>}</div>
          {t.destination ? (
            <CourierMap restaurant={t.restaurant} destination={t.destination} route={t.route} courier={t.courier} />
          ) : (
            <div className="empty"><div className="big">🛍️</div>Самовивіз: {t.restaurant.name}, {t.restaurant.address}</div>
          )}
          {order.status === 'DELIVERING' && <div className="progress" style={{ marginTop: 12 }}><div style={{ width: `${t.progress}%` }} /></div>}
        </div>
        <div className="card">
          <h2>Деталі</h2>
          {order.items.map(i => <div key={i.name} className="summary-line"><span>{i.name} × {i.quantity}</span><span>{money(i.price * i.quantity)}</span></div>)}
          <div className="summary-line muted"><span>Доставка</span><span>{money(order.delivery_fee)}</span></div>
          {order.discount > 0 && <div className="summary-line" style={{ color: 'var(--green)' }}><span>Знижка</span><span>−{money(order.discount)}</span></div>}
          {order.bonus_used > 0 && <div className="summary-line" style={{ color: 'var(--green)' }}><span>Бонуси</span><span>−{money(order.bonus_used)}</span></div>}
          <div className="summary-total"><span>Разом</span><span>{money(order.total)}</span></div>
          <div className="small muted" style={{ marginTop: 12 }}>
            <div>💳 {PAYMENT_LABELS[order.payment_method]} · {({ PAID: 'оплачено', PENDING: 'очікує оплати', REFUNDED: 'повернено' } as any)[order.payment_status] ?? order.payment_status}</div>
            {order.address && <div>📍 {order.address}</div>}
            {order.comment && <div>💬 {order.comment}</div>}
          </div>
          {['ACCEPTED', 'PREPARING'].includes(order.status) && <button className="btn danger block" style={{ marginTop: 14 }} onClick={cancel}>Скасувати замовлення</button>}
        </div>
      </div>
    </div>
  );
}
