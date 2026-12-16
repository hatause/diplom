import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { errorText } from '@/api/companion';
import { useAuthStore } from '@/store/auth.store';
import { UserPlus, Mail, Lock, User, ArrowRight } from 'lucide-react';
import { AuthField } from './AuthField';

export default function RegisterPage() {
  const { register } = useAuthStore();
  const [form, setForm] = useState({ email: '', password: '', firstName: '', lastName: '', groupCode: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const update = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      await register(form);
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h1>Создать аккаунт</h1>
      <p style={{ color: 'var(--text-tertiary)', fontSize: 14, marginBottom: 28 }}>
        Начните обучение с AI-помощником
      </p>

      {error && (
        <p className="auth-alert" role="alert">
          {error}
        </p>
      )}
      <div className="auth-fields">
        <div className="auth-names">
          <AuthField
            icon={User}
            label="Имя"
            autoComplete="given-name"
            placeholder="Имя"
            value={form.firstName}
            onChange={(e) => update('firstName', e.target.value)}
            required
          />
          <AuthField
            icon={User}
            label="Фамилия"
            autoComplete="family-name"
            placeholder="Фамилия"
            value={form.lastName}
            onChange={(e) => update('lastName', e.target.value)}
            required
          />
        </div>
        <AuthField
          icon={Mail}
          type="email"
          label="Email"
          autoComplete="email"
          placeholder="Email"
          value={form.email}
          onChange={(e) => update('email', e.target.value)}
          required
        />
        <AuthField
          icon={Lock}
          type="password"
          label="Пароль (мин. 8 символов)"
          autoComplete="new-password"
          placeholder="Пароль (мин. 8 символов)"
          value={form.password}
          onChange={(e) => update('password', e.target.value)}
          minLength={8}
          required
        />
        <AuthField
          icon={User}
          label="Код группы (необязательно)"
          autoComplete="off"
          placeholder="Код группы (необязательно)"
          value={form.groupCode}
          onChange={(e) => update('groupCode', e.target.value)}
        />
      </div>
      <button
        aria-busy={loading}
        type="submit"
        disabled={loading}
        className="btn-gradient"
        style={{
          width: '100%',
          padding: '15px 20px',
          borderRadius: 16,
          fontSize: 15,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          opacity: loading ? 0.7 : 1,
        }}
      >
        {loading ? (
          <div
            role="status"
            aria-label="Загрузка"
            style={{
              width: 20,
              height: 20,
              border: '2px solid rgba(255,255,255,0.3)',
              borderTopColor: 'white',
              borderRadius: '50%',
              animation: 'spin 0.6s linear infinite',
            }}
          />
        ) : (
          <>
            <UserPlus size={18} />
            Создать аккаунт
            <ArrowRight size={16} style={{ marginLeft: 'auto' }} />
          </>
        )}
      </button>

      <p style={{ textAlign: 'center', marginTop: 24, fontSize: 13, color: 'var(--text-tertiary)' }}>
        Уже есть аккаунт?{' '}
        <Link to="/login" style={{ color: 'var(--text-accent)', fontWeight: 600, textDecoration: 'none' }}>
          Войти
        </Link>
      </p>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </form>
  );
}
