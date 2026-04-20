import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { api } from '../../../lib/api';
import { useSession } from '../../../providers/SessionProvider';
import { useToast } from '../../../providers/ToastProvider';
import { PATHS } from '../../../routes';
import { Button } from '../../../components/primitives/Button';
import { Field } from '../../../components/primitives/Field';
import { DropZone } from '../../../components/primitives/DropZone';
import { TrackLookupPanel } from '../../../components/features/replacements/TrackLookupPanel';

const emptyLookup = () => ({
  loading: false,
  queried: false,
  error: '',
  items: [],
  exactMatch: null,
  selectedTrackId: ''
});

export const ArtistUploadPage = () => {
  const { token, currentUser } = useSession();
  const toast = useToast();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [albumTitle, setAlbumTitle] = useState('');
  const [description, setDescription] = useState('');
  const [trackId, setTrackId] = useState('');
  const [audioFile, setAudioFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [lookup, setLookup] = useState(emptyLookup);
  const [busy, setBusy] = useState(false);

  const searchYandex = async () => {
    if (!title.trim()) {
      setLookup((prev) => ({ ...prev, error: 'Укажи хотя бы название трека', queried: true }));
      return;
    }
    setLookup((prev) => ({ ...prev, loading: true, error: '', queried: true }));
    try {
      const data = await api.yandexSearch(token, {
        title: title.trim(),
        artistName: currentUser.artistName || currentUser.displayName,
        albumTitle: albumTitle.trim()
      });
      setLookup({
        loading: false,
        queried: true,
        error: '',
        items: data.items || [],
        exactMatch: data.exactMatch || null,
        selectedTrackId: data.exactMatch ? data.exactMatch.trackId : ''
      });
      if (data.exactMatch) {
        setTrackId(data.exactMatch.trackId);
      }
    } catch (error) {
      setLookup((prev) => ({ ...prev, loading: false, error: error.message || 'Ошибка поиска' }));
    }
  };

  const pickCandidate = (item) => {
    setLookup((prev) => ({ ...prev, selectedTrackId: item.trackId }));
    setTrackId(item.trackId);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!audioFile) {
      toast.error('Выбери аудиофайл');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set('title', title.trim());
      fd.set('albumTitle', albumTitle.trim());
      fd.set('description', description.trim());
      if (trackId.trim()) fd.set('trackId', trackId.trim());
      if (audioFile) fd.set('audioFile', audioFile);
      if (coverFile) fd.set('coverFile', coverFile);
      await api.uploadReplacement(token, fd);
      toast.success('Трек загружен и попал в правила');
      navigate(PATHS.artist.rules);
    } catch (error) {
      toast.error(error.message || 'Не удалось загрузить');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">Новый трек</span>
          <h1>Загрузить аудио</h1>
          <p>Выбери файл, укажи название — и мы попробуем закрепить его за конкретным trackId Яндекса.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5" style={{ alignItems: 'start' }}>
        <section className="card card--elevated">
          <form onSubmit={submit} className="stack gap-3">
            <Field label="Название">
              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
              />
            </Field>
            <Field label="Альбом" hint="Необязательно, помогает точнее искать в Яндексе">
              <input
                type="text"
                value={albumTitle}
                onChange={(event) => setAlbumTitle(event.target.value)}
              />
            </Field>
            <Field label="Описание" hint="Короткое пояснение для своих">
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </Field>
            <Field label="Track ID" hint="Можно оставить пустым — закрепится автоматически при первом воспроизведении">
              <input
                type="text"
                value={trackId}
                onChange={(event) => setTrackId(event.target.value)}
              />
            </Field>
            <DropZone
              label="Аудиофайл"
              hint="mp3 / flac / m4a / ogg / wav"
              accept="audio/*"
              file={audioFile}
              onFileChange={setAudioFile}
            />
            <DropZone
              label="Обложка"
              hint="jpg / png / webp — необязательно"
              accept="image/*"
              file={coverFile}
              onFileChange={setCoverFile}
            />
            <Button type="submit" disabled={busy}>
              {busy ? 'Загружаем…' : 'Сохранить трек'}
            </Button>
          </form>
        </section>

        <TrackLookupPanel
          lookup={lookup}
          onSearch={searchYandex}
          onPick={pickCandidate}
          disabled={busy || !title.trim()}
        />
      </div>
    </>
  );
};
