import React, { useCallback, useEffect, useState } from 'react';

import { api } from '../../../lib/api';
import { useSession } from '../../../providers/SessionProvider';
import { useToast } from '../../../providers/ToastProvider';
import { Field } from '../../../components/primitives/Field';
import { ConfirmDialog } from '../../../components/primitives/ConfirmDialog';
import { ReplacementCard } from '../../../components/features/replacements/ReplacementCard';

export const AdminRulesPage = () => {
  const { token } = useSession();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listReplacements(token, filter.trim() || undefined);
      setItems(data.items || []);
    } catch (error) {
      toast.error(error.message || 'Не удалось загрузить');
    } finally {
      setLoading(false);
    }
  }, [token, toast, filter]);

  useEffect(() => {
    const timer = setTimeout(load, 200);
    return () => clearTimeout(timer);
  }, [load]);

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
          <span className="eyebrow">Глобально</span>
          <h1>Все правила подмены</h1>
          <p>Список всех правил всех артистов. Фильтр по slug показывает правила конкретного артиста.</p>
        </div>
        <div className="page-head__actions page-head__actions--stack">
          <Field label="Фильтр">
            <input
              type="text"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="slug артиста"
            />
          </Field>
        </div>
      </div>

      {loading ? <p className="muted">Загрузка…</p> : items.length === 0 ? (
        <div className="empty-state">
          <h3>Ничего не найдено</h3>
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
        title="Удалить правило у артиста?"
        confirmLabel="Удалить"
        busy={deleting}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
        onConfirm={confirmDelete}
      >
        {pendingDelete
          ? `«${pendingDelete.title}» — ${pendingDelete.artistName}. Файл в хранилище тоже пропадёт.`
          : null}
      </ConfirmDialog>
    </>
  );
};
