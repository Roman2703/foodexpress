import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', address: '' });
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    try {
      if (mode === 'login') await login(form.email, form.password); else await register(form);
      nav(params.get('next') ?? '/');
    } catch (err: any) { setError(err.message); }
  };
  const field = (k: keyof typeof form, label: string, type = 'text') => (
    <div><label>{label}</label><input type={type} value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} /></div>
  );

  return (
    <div className="container">
      <form className="card auth-box stack" onSubmit={submit}>
        <div className="tabs">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Вхід</button>
          <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Реєстрація</button>
        </div>
        {mode === 'register' && field('name', "Ім'я")}
        {field('email', 'E-mail', 'email')}
        {field('password', 'Пароль', 'password')}
        {mode === 'register' && field('phone', 'Телефон')}
        {mode === 'register' && field('address', 'Адреса доставки')}
        {error && <div className="error">{error}</div>}
        <button className="btn block">{mode === 'login' ? 'Увійти' : 'Створити акаунт'}</button>
        {mode === 'login' && (
          <div className="small muted">
            Демо-акаунти: <b>demo@food.ua</b> / demo123 (клієнт), <b>premium@food.ua</b> / demo123 (преміум), <b>admin@food.ua</b> / admin123 (адміністратор)
          </div>
        )}
      </form>
    </div>
  );
}
