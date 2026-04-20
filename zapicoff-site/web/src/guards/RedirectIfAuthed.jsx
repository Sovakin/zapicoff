import React from 'react';
import { Navigate } from 'react-router-dom';

import { useSession } from '../providers/SessionProvider';
import { PATHS } from '../routes';

export const RedirectIfAuthed = ({ children }) => {
  const { currentUser, status } = useSession();
  if (status === 'loading') return null;
  if (currentUser) {
    return <Navigate to={PATHS.cabinet} replace />;
  }
  return children;
};
