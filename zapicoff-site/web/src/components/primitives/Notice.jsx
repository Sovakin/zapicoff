import React from 'react';

export const Notice = ({ type = 'info', title, children, onClose }) => (
  <div className={`notice notice--${type}`} role="status">
    <div>
      {title ? <strong>{title}</strong> : null}
      <p>{children}</p>
    </div>
    {onClose ? (
      <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
        Закрыть
      </button>
    ) : null}
  </div>
);
