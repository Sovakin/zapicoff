import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useSession } from '../providers/SessionProvider';
import { useToast } from '../providers/ToastProvider';
import { PATHS } from '../routes';
import { Button } from '../components/primitives/Button';
import { Field } from '../components/primitives/Field';

export const LoginPage = () => {
  const { login } = useSession();
  const toast = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await login({ email: email.trim(), password });
      toast.success('Добро пожаловать в кабинет');
      navigate(PATHS.cabinet, { replace: true });
    } catch (error) {
      toast.error(error.message || 'Не удалось войти');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-card auth-card--brand">
      <span className="auth-card__accent-bar" aria-hidden="true" />
      <span className="eyebrow eyebrow--brand">Вход</span>
      <h1 className="display">С возвращением</h1>
      <p>Введите email и пароль, чтобы попасть в кабинет и управлять своими правилами подмены.</p>
      <form onSubmit={submit}>
        <Field label="Email">
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </Field>
        <Field label="Пароль">
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={6}
          />
        </Field>
        <Button type="submit" disabled={busy} block>
          {busy ? 'Входим…' : 'Войти'}
        </Button>
      </form>
      <div className="auth-card__alt">
        Ещё нет аккаунта? <Link to={PATHS.register}>Создать</Link>
      </div>
    </div>
  );
};
