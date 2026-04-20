import React from 'react';

export const StatusDot = ({ live = false }) => (
  <span className={live ? 'status-dot status-dot--live' : 'status-dot'} aria-hidden="true" />
);
