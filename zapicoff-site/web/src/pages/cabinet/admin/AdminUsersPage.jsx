import React, { useCallback, useEffect, useState } from 'react';

import { api } from '../../../lib/api';
import { useSession } from '../../../providers/SessionProvider';
import { useToast } from '../../../providers/ToastProvider';
import { initials } from '../../../lib/format';
import { Badge } from '../../../components/primitives/Badge';

const roleLabel = (role) => role === 'admin' ? 'Админ' : role === 'artist' ? 'Артист' : 'Слушатель';
const roleVariant = (role) => role === 'admin' ? 'danger' : role === 'artist' ? 'success' : 'default';

export const AdminUsersPage = () => {
  const { token } = useSession();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api.listUsers(token);
      setUsers(data.items || []);
    } catch (error) {
      toast.error(error.message || 'Не удалось загрузить пользователей');
    } finally {
      setLoading(false);
    }
  }, [token, toast]);

  useEffect(() => { load(); }, [load]);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">Пользователи</span>
          <h1>Все аккаунты</h1>
          <p>Три роли: слушатель, артист, админ. Апгрейд роли — через модерацию заявок.</p>
        </div>
      </div>

      {loading ? <p className="muted">Загрузка…</p> : users.length === 0 ? (
        <div className="empty-state">
          <h3>В базе пусто</h3>
        </div>
      ) : (
        <div className="user-grid">
          {users.map((user) => (
            <article key={user.id} className="user-card">
              <div className="user-card__avatar">{initials(user.displayName)}</div>
              <div className="user-card__body grow">
                <strong>{user.displayName}</strong>
                <span>{user.email}</span>
                {user.ownerSlug ? <span className="mono">@{user.ownerSlug}</span> : null}
              </div>
              <Badge variant={roleVariant(user.role)}>{roleLabel(user.role)}</Badge>
            </article>
          ))}
        </div>
      )}
    </>
  );
};
