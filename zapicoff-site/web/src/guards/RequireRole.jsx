import React from 'react';
import { Navigate } from 'react-router-dom';

import { useSession } from '../providers/SessionProvider';
import { PATHS } from '../routes';

const homeForRole = (role) => {
  if (role === 'admin') return PATHS.admin.home;
  if (role === 'artist') return PATHS.artist.home;
  return PATHS.user.home;
};

export const RequireRole = ({ allow, children }) => {
  const { currentUser } = useSession();
  if (!currentUser) {
    return <Navigate to={PATHS.login} replace />;
  }
  const allowed = Array.isArray(allow) ? allow : [allow];
  if (!allowed.includes(currentUser.role)) {
    return <Navigate to={homeForRole(currentUser.role)} replace />;
  }
  return children;
};
