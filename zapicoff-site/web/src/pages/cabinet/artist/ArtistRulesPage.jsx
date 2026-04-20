import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { api } from '../../../lib/api';
import { useSession } from '../../../providers/SessionProvider';
import { useToast } from '../../../providers/ToastProvider';
import { PATHS } from '../../../routes';
import { ConfirmDialog } from '../../../components/primitives/ConfirmDialog';
import { ReplacementCard } from '../../../components/features/replacements/ReplacementCard';

export const ArtistRulesPage = () => {
  const { token } = useSession();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.listReplacements(token);
      setItems(data.items || []);
    } catch (error) {
      toast.error(error.message || 'Не удалось загрузить список');
    } finally {
      setLoading(false);
    }
  }, [token, toast]);

  useEffect(() => { load(); }, [load]);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.deleteReplacement(token, pendingDelete.id);
      setItems((prev) => prev.filter((item) => item.id !== pendingDelete.id));
      toast.success('Правило удалено');
      setPendingDelete(null);
    } catch (error) {
      toast.error(error.message || 'Не удалось удалить');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">Мои правила</span>
          <h1>Все мои подмены</h1>
          <p>Каждое правило активно в плеере слушателей, у которых включён мод.</p>
        </div>
        <div className="page-head__actions">
          <Link to={PATHS.artist.upload} className="btn btn--primary">Новый трек</Link>
        </div>
      </div>

      {loading ? <p className="muted">Загрузка…</p> : items.length === 0 ? (
        <div className="empty-state">
          <h3>Правил ещё нет</h3>
          <p>Загрузи первый трек — он сразу попадёт в список.</p>
          <div style={{ marginTop: '1rem' }}>
            <Link to={PATHS.artist.upload} className="btn btn--secondary">Загрузить</Link>
          </div>
        </div>
      ) : (
        <div className="rule-list">
          {items.map((item) => (
            <ReplacementCard
              key={item.id}
              item={item}
              onDelete={() => setPendingDelete(item)}
              canDelete
              token={token}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Удалить правило?"
        confirmLabel="Удалить"
        busy={deleting}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
        onConfirm={confirmDelete}
      >
        {pendingDelete
          ? `«${pendingDelete.title}» — файл в хранилище тоже пропадёт. Действие не откатывается.`
          : null}
      </ConfirmDialog>
    </>
  );
};
