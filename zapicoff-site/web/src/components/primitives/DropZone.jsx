import React, { useRef, useState } from 'react';

import { formatFileLabel } from '../../lib/format';

export const DropZone = ({ file, onFileChange, accept, label, hint, emptyLabel }) => {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);

  const openPicker = () => inputRef.current?.click();

  const handleChange = (event) => {
    const next = event.target.files && event.target.files[0] ? event.target.files[0] : null;
    onFileChange(next);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    const dropped = event.dataTransfer.files && event.dataTransfer.files[0] ? event.dataTransfer.files[0] : null;
    if (dropped) {
      onFileChange(dropped);
    }
  };

  return (
    <div
      className={dragActive ? 'dropzone dropzone--active' : 'dropzone'}
      onClick={openPicker}
      onDragEnter={(event) => { event.preventDefault(); setDragActive(true); }}
      onDragOver={(event) => { event.preventDefault(); setDragActive(true); }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openPicker();
        }
      }}
    >
      <div className="field__label">{label}</div>
      <div className="dropzone__file">
        {file ? formatFileLabel(file) : emptyLabel || 'Перетащи файл сюда или нажми, чтобы выбрать'}
      </div>
      {hint ? <div className="dropzone__hint">{hint}</div> : null}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleChange}
      />
    </div>
  );
};
