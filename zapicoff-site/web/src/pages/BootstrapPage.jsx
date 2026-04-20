import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useSession } from '../providers/SessionProvider';
import { useToast } from '../providers/ToastProvider';
import { api } from '../lib/api';
import { PATHS } from '../routes';
import { Button } from '../components/primitives/Button';
import { Field } from '../components/primitives/Field';

export const BootstrapPage = () => {
  const { bootstrap } = useSession();
  const toast = useToast();
  const navigate = useNavigate();
  const [status, setStatus] = useState({ needsAdminSetup: true });
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.bootstrapStatus()
      .then((data) => setStatus(data))
      .catch(() => setStatus({ needsAdminSetup: true }));
  }, []);

  useEffect(() => {
    if (!status.needsAdminSetup) {
      navigate(PATHS.login, { replace: true });
    }
  }, [status, navigate]);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await bootstrap({ displayName: displayName.trim(), email: email.trim(), password });
      toast.success('Админ создан, добро пожаловать');
      navigate(PATHS.admin.home, { replace: true });
    } catch (error) {
      toast.error(error.message || 'Не удалось создать админа');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-card auth-card--brand">
      <span className="auth-card__accent-bar" aria-hidden="true" />
      <span className="eyebrow eyebrow--brand">Первый запуск</span>
      <h1 className="display">Создай администратора</h1>
      <p>
        Это первый запуск сервера — в базе нет ни одного аккаунта. Создай администратора, дальше обычная регистрация
        пойдёт через страницу <Link to={PATHS.register}>регистрации</Link>.
      </p>
      <form onSubmit={submit}>
        <Field label="Имя">
          <input
            type="text"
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
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </Field>
        <Field label="Пароль" hint="Минимум 6 символов">
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={6}
          />
        </Field>
        <Button type="submit" disabled={busy} block>
          {busy ? 'Создаём…' : 'Создать админа'}
        </Button>
      </form>
    </div>
  );
};
