import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { api } from '../../../lib/api';
import { useSession } from '../../../providers/SessionProvider';
import { useToast } from '../../../providers/ToastProvider';
import { slugify } from '../../../lib/format';
import { PATHS } from '../../../routes';
import { Button } from '../../../components/primitives/Button';
import { Field } from '../../../components/primitives/Field';
import { Badge } from '../../../components/primitives/Badge';

export const UserApplyPage = () => {
  const { token } = useSession();
  const toast = useToast();
  const navigate = useNavigate();

  const [existing, setExisting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [artistName, setArtistName] = useState('');
  const [bio, setBio] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.getMyApplication(token)
      .then((data) => { if (!cancelled) setExisting(data.item || null); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  const slugPreview = slugify(artistName);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.submitApplication(token, {
        artistName: artistName.trim(),
        bio: bio.trim(),
        portfolioUrl: portfolioUrl.trim()
      });
      toast.success('Заявка отправлена, жди решения админа');
      navigate(PATHS.user.home);
    } catch (error) {
      toast.error(error.message || 'Не удалось отправить заявку');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <p className="muted">Загрузка…</p>;
  }

  if (existing && (existing.status === 'pending' || existing.status === 'approved')) {
    return (
      <>
        <div className="page-head">
          <div>
            <span className="eyebrow">Заявка</span>
            <h1>У тебя уже есть заявка</h1>
          </div>
          <Badge variant={existing.status === 'approved' ? 'success' : 'warning'}>
            {existing.status === 'approved' ? 'Одобрено' : 'На рассмотрении'}
          </Badge>
        </div>
        <section className="card">
          <h3>{existing.artistName}</h3>
          {existing.bio ? <p className="muted" style={{ marginTop: '0.8rem' }}>{existing.bio}</p> : null}
          {existing.portfolioUrl ? (
            <p className="muted mono" style={{ marginTop: '0.4rem' }}>{existing.portfolioUrl}</p>
          ) : null}
          <div style={{ marginTop: '1.4rem' }}>
            <Link to={PATHS.user.home} className="btn btn--secondary">Вернуться в профиль</Link>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">Заявка на артиста</span>
          <h1>Расскажи о себе</h1>
          <p>
            Пара строк для админа — и у тебя появится полноценный кабинет артиста с загрузкой треков и привязкой к
            trackId Яндекса.
          </p>
        </div>
      </div>
      <section className="card card--elevated" style={{ maxWidth: '640px' }}>
        <form onSubmit={submit} className="stack gap-3">
          <Field label="Имя артиста" hint={slugPreview ? `Slug: ${slugPreview}` : 'Slug сгенерируется автоматически'}>
            <input
              type="text"
              value={artistName}
              onChange={(event) => setArtistName(event.target.value)}
              required
              maxLength={80}
              placeholder="Как тебя подписывать в плеере"
            />
          </Field>
          <Field label="О себе" hint="До 500 символов. Стиль, город, чем интересен.">
            <textarea
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              maxLength={500}
            />
          </Field>
          <Field label="Ссылка на портфолио" hint="SoundCloud, Bandcamp, YouTube — любое место, где можно послушать.">
            <input
              type="url"
              value={portfolioUrl}
              onChange={(event) => setPortfolioUrl(event.target.value)}
              placeholder="https://"
            />
          </Field>
          <Button type="submit" disabled={busy}>
            {busy ? 'Отправляем…' : 'Отправить заявку'}
          </Button>
        </form>
      </section>
    </>
  );
};
