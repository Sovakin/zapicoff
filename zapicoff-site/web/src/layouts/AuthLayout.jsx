import React from 'react';
import { Outlet } from 'react-router-dom';

export const AuthLayout = () => (
  <div className="auth-shell">
    <Outlet />
  </div>
);
