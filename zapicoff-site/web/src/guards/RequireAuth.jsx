import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import { useSession } from '../providers/SessionProvider';
import { PATHS } from '../routes';

export const RequireAuth = ({ children }) => {
  const { currentUser, status } = useSession();
  const location = useLocation();

  if (status === 'loading') {
    return <div className="container" style={{ paddingBlock: '4rem' }}>Загрузка…</div>;
  }
  if (!currentUser) {
    return <Navigate to={PATHS.login} state={{ from: location }} replace />;
  }
  return children;
};
