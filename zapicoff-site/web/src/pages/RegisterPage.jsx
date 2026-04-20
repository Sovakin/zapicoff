import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useSession } from '../providers/SessionProvider';
import { useToast } from '../providers/ToastProvider';
import { PATHS } from '../routes';
import { Button } from '../components/primitives/Button';
import { Field } from '../components/primitives/Field';

export const RegisterPage = () => {
  const { register } = useSession();
  const toast = useToast();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await register({ displayName: displayName.trim(), email: email.trim(), password });
      toast.success('Аккаунт создан, пока ты — слушатель');
      navigate(PATHS.cabinet, { replace: true });
    } catch (error) {
      toast.error(error.message || 'Не удалось зарегистрироваться');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-card auth-card--accent">
      <span className="auth-card__accent-bar" aria-hidden="true" />
      <span className="eyebrow eyebrow--accent">Новый аккаунт</span>
      <h1 className="display">Создай аккаунт</h1>
      <p>Регистрация бесплатная. После создания ты получишь базовый кабинет слушателя — с глобальным тумблером мода.</p>
      <form onSubmit={submit}>
        <Field label="Как к тебе обращаться">
          <input
            type="text"
            autoComplete="nickname"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
            minLength={2}
            maxLength={80}
          />
        </Field>
        <Field label="Email">
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </Field>
        <Field label="Пароль" hint="Минимум 6 символов">
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={6}
          />
        </Field>
        <Button type="submit" disabled={busy} block>
          {busy ? 'Создаём…' : 'Создать аккаунт'}
        </Button>
      </form>
      <div className="auth-card__alt">
        Уже есть аккаунт? <Link to={PATHS.login}>Войти</Link>
      </div>
    </div>
  );
};
