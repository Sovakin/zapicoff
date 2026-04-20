import React from 'react';
import { Outlet } from 'react-router-dom';

export const PublicLayout = () => (
  <div className="landing">
    <a className="skip-link" href="#main-content">К содержимому</a>
    <div id="main-content">
      <Outlet />
    </div>
  </div>
);
