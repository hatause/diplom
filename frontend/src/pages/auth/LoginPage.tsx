import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { errorText } from '@/api/companion';
import { useAuthStore } from '@/store/auth.store';
import { LogIn, Mail, Lock, ArrowRight } from 'lucide-react';
import { AuthField } from './AuthField';

export default function LoginPage() {
  const { login } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h1>Добро пожаловать</h1>
      <p style={{ color: 'var(--text-tertiary)', fontSize: 14, marginBottom: 28 }}>
        Войдите, чтобы продолжить обучение
      </p>

      {error && (
        <p className="auth-alert" role="alert">
          {error}
        </p>
      )}
      <div className="auth-fields">
        <AuthField
          icon={Mail}
          type="email"
          label="Email"
          autoComplete="username"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <AuthField
          icon={Lock}
          type="password"
          label="Пароль"
          autoComplete="current-password"
          placeholder="Пароль"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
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
            <LogIn size={18} />
            Войти
            <ArrowRight size={16} style={{ marginLeft: 'auto' }} />
          </>
        )}
      </button>

      <p style={{ textAlign: 'center', marginTop: 24, fontSize: 13, color: 'var(--text-tertiary)' }}>
        Нет аккаунта?{' '}
        <Link to="/register" style={{ color: 'var(--text-accent)', fontWeight: 600, textDecoration: 'none' }}>
          Зарегистрироваться
        </Link>
      </p>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </form>
  );
}
