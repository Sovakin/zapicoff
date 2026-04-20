import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';

import { PATHS } from '../routes';
import { useSession } from '../providers/SessionProvider';
import { useSettings } from '../providers/SettingsProvider';
import { Button } from '../components/primitives/Button';
import { StatusDot } from '../components/primitives/StatusDot';

const navForRole = (role) => {
  if (role === 'admin') {
    return [
      { to: PATHS.admin.home, label: 'Обзор', end: true },
      { to: PATHS.admin.users, label: 'Пользователи' },
      { to: PATHS.admin.applications, label: 'Заявки' },
      { to: PATHS.admin.rules, label: 'Все правила' }
    ];
  }
  if (role === 'artist') {
    return [
      { to: PATHS.artist.home, label: 'Обзор', end: true },
      { to: PATHS.artist.upload, label: 'Загрузить' },
      { to: PATHS.artist.rules, label: 'Мои правила' }
    ];
  }
  return [
    { to: PATHS.user.home, label: 'Профиль', end: true },
    { to: PATHS.user.apply, label: 'Стать артистом' }
  ];
};

const roleLabel = (role) => {
  if (role === 'admin') return 'Админ';
  if (role === 'artist') return 'Артист';
  return 'Слушатель';
};

export const CabinetLayout = () => {
  const { currentUser, logout } = useSession();
  const { enabled, busy, toggle } = useSettings();

  if (!currentUser) {
    return null;
  }

  const navItems = navForRole(currentUser.role);

  return (
    <div className="cabinet">
      <a className="skip-link" href="#main-content">К содержимому</a>
      <header className="topbar">
        <Link to={PATHS.cabinet} className="topbar__brand" aria-label="ZapicOFF — в обзор">
          <span>ZapicOFF</span>
        </Link>
        <nav className="topbar__nav" aria-label="Разделы кабинета">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => (isActive ? 'is-active' : '')}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="topbar__actions">
          <Button
            variant="mod"
            size="sm"
            disabled={busy}
            onClick={() => toggle(!enabled)}
            data-active={enabled ? 'true' : 'false'}
            aria-pressed={enabled}
            aria-label={enabled ? 'Выключить мод' : 'Включить мод'}
          >
            <StatusDot live={enabled} />
            <span className="topbar__mod-label">
              {enabled ? 'Мод активен' : 'Мод выключен'}
            </span>
          </Button>
          <div className="topbar__profile">
            <div className="stack">
              <strong>{currentUser.displayName}</strong>
              <span>{roleLabel(currentUser.role)} · {currentUser.email}</span>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={logout}>Выйти</Button>
        </div>
      </header>
      <main id="main-content" className="cabinet__body">
        <Outlet />
      </main>
    </div>
  );
};
