import React from 'react';
import { Navigate } from 'react-router-dom';

import { useSession } from '../../providers/SessionProvider';
import { PATHS } from '../../routes';

export const CabinetIndex = () => {
  const { currentUser } = useSession();
  if (!currentUser) return <Navigate to={PATHS.login} replace />;
  if (currentUser.role === 'admin') return <Navigate to={PATHS.admin.home} replace />;
  if (currentUser.role === 'artist') return <Navigate to={PATHS.artist.home} replace />;
  return <Navigate to={PATHS.user.home} replace />;
};
