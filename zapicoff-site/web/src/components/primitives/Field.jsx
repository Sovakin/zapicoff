import React from 'react';

export const Field = ({ label, hint, error, children }) => (
  <label className="field">
    {label ? <span className="field__label">{label}</span> : null}
    {children}
    {error ? <span className="field__error">{error}</span> : hint ? <span className="field__hint">{hint}</span> : null}
  </label>
);
