import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { api, fmtDate } from '../api/client';

interface Notification { id: number; title: string; message: string; is_read: number; created_at: string }

export default function Header() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const nav = useNavigate();
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    const load = () => api<Notification[]>('/me/notifications').then(setItems).catch(() => {});
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [user]);

  const unread = items.filter(n => !n.is_read).length;
  const toggle = async () => {
    setOpen(o => !o);
    if (!open && unread) { await api('/me/notifications/read', { method: 'POST' }); setTimeout(() => setItems(i => i.map(n => ({ ...n, is_read: 1 }))), 1500); }
  };

  return (
    <header className="header">
      <div className="container">
        <Link to="/" className="logo">🛵 Food<span>Express</span></Link>
        <nav className="nav">
          <NavLink to="/" end>Заклади</NavLink>
          {user && <NavLink to="/orders">Мої замовлення</NavLink>}
          {user && <NavLink to="/profile">Кабінет</NavLink>}
          {user?.role === 'ADMIN' && <NavLink to="/admin">Адмін-панель</NavLink>}
        </nav>
        <div className="header-right">
          {user && (
            <div style={{ position: 'relative' }}>
              <button className="icon-btn" onClick={toggle} title="Сповіщення">🔔{unread > 0 && <span className="badge-count">{unread}</span>}</button>
              {open && (
                <div className="card dropdown">
                  <h3>Сповіщення</h3>
                  {items.length === 0 && <p className="muted small">Поки що немає сповіщень</p>}
                  {items.map(n => (
                    <div key={n.id} className={`notif ${n.is_read ? '' : 'unread'}`}>
                      <b>{n.title}</b>
                      <div className="small muted">{n.message}</div>
                      <div className="small muted">{fmtDate(n.created_at)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <button className="icon-btn" onClick={() => nav('/cart')} title="Кошик">🛒{count > 0 && <span className="badge-count">{count}</span>}</button>
          {user ? (
            <>
              <span className="small muted">{user.name}</span>
              <button className="btn secondary small" onClick={() => { logout(); nav('/'); }}>Вийти</button>
            </>
          ) : (
            <Link to="/login" className="btn small">Увійти</Link>
          )}
        </div>
      </div>
    </header>
  );
}
