import React from 'react';

export const Badge = ({ variant = 'default', children }) => (
  <span className={variant === 'default' ? 'badge' : `badge badge--${variant}`}>
    {children}
  </span>
);
