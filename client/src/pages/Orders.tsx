import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, DELIVERY_LABELS, fmtDate, money, STATUS_LABELS } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface Order {
  id: number; status: string; restaurant_name: string; restaurant_image: string; total: number; delivery_type: string;
  payment_method: string; created_at: string; bonus_earned: number; reviewed: boolean;
  items: { name: string; quantity: number; price: number }[];
}

export default function Orders() {
  const { refresh } = useAuth();
  const nav = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [msg, setMsg] = useState('');
  const [reviewFor, setReviewFor] = useState<number | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const load = () => api<Order[]>('/orders').then(setOrders);
  useEffect(() => { load(); }, []);

  const reorder = async (id: number) => {
    try {
      const o = await api<{ id: number }>(`/orders/${id}/reorder`, { method: 'POST', body: {} });
      await refresh(); nav(`/orders/${o.id}`);
    } catch (e: any) { setMsg(e.message); }
  };
  const sendReview = async (id: number) => {
    try { await api(`/orders/${id}/review`, { body: { rating, comment } }); setReviewFor(null); setComment(''); load(); }
    catch (e: any) { setMsg(e.message); }
  };

  return (
    <div className="container page">
      <h1>Мої замовлення</h1>
      <p className="muted">Історія, відстеження та повторне замовлення в один клік</p>
      {msg && <div className="error">{msg}</div>}
      {orders.length === 0 && <div className="empty"><div className="big">📦</div>Ви ще нічого не замовляли</div>}
      <div className="stack" style={{ marginTop: 18 }}>
        {orders.map(o => (
          <div className="card" key={o.id}>
            <div className="row between">
              <div className="row">
                <div className="dish-img">{o.restaurant_image}</div>
                <div>
                  <b>#{o.id} · {o.restaurant_name}</b>
                  <div className="small muted">{fmtDate(o.created_at)} · {DELIVERY_LABELS[o.delivery_type]} · {o.payment_method === 'ONLINE' ? 'онлайн' : 'готівка'}</div>
                </div>
              </div>
              <div className="row">
                <span className={`status ${o.status}`}>{STATUS_LABELS[o.status]}</span>
                <b style={{ minWidth: 80, textAlign: 'right' }}>{money(o.total)}</b>
              </div>
            </div>
            <div className="small muted" style={{ margin: '10px 0' }}>{o.items.map(i => `${i.name} × ${i.quantity}`).join(', ')}
              {o.bonus_earned > 0 && <span style={{ color: 'var(--green)' }}> · +{o.bonus_earned} бонусів</span>}</div>
            <div className="row">
              <Link to={`/orders/${o.id}`} className="btn secondary small">📍 Деталі та відстеження</Link>
              <button className="btn small" onClick={() => reorder(o.id)}>🔁 Повторити в 1 клік</button>
              {o.status === 'DELIVERED' && !o.reviewed && <button className="btn ghost small" onClick={() => setReviewFor(o.id)}>⭐ Залишити відгук</button>}
              {o.reviewed && <span className="small muted">✓ Відгук залишено</span>}
            </div>
            {reviewFor === o.id && (
              <div className="row" style={{ marginTop: 12 }}>
                <select value={rating} onChange={e => setRating(Number(e.target.value))} style={{ width: 120 }}>
                  {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
                </select>
                <input placeholder="Ваш коментар" value={comment} onChange={e => setComment(e.target.value)} />
                <button className="btn small" onClick={() => sendReview(o.id)}>Надіслати</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
