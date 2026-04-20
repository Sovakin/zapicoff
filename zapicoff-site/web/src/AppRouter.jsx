import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';

import { PublicLayout } from './layouts/PublicLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { CabinetLayout } from './layouts/CabinetLayout';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { BootstrapPage } from './pages/BootstrapPage';
import { NotFoundPage } from './pages/NotFoundPage';

import { RequireAuth } from './guards/RequireAuth';
import { RequireRole } from './guards/RequireRole';
import { RedirectIfAuthed } from './guards/RedirectIfAuthed';

import { SettingsProvider } from './providers/SettingsProvider';
import { CabinetIndex } from './pages/cabinet/CabinetIndex';

const UserHomePage = lazy(() => import('./pages/cabinet/user/UserHomePage').then((m) => ({ default: m.UserHomePage })));
const UserApplyPage = lazy(() => import('./pages/cabinet/user/UserApplyPage').then((m) => ({ default: m.UserApplyPage })));
const ArtistHomePage = lazy(() => import('./pages/cabinet/artist/ArtistHomePage').then((m) => ({ default: m.ArtistHomePage })));
const ArtistUploadPage = lazy(() => import('./pages/cabinet/artist/ArtistUploadPage').then((m) => ({ default: m.ArtistUploadPage })));
const ArtistRulesPage = lazy(() => import('./pages/cabinet/artist/ArtistRulesPage').then((m) => ({ default: m.ArtistRulesPage })));
const AdminHomePage = lazy(() => import('./pages/cabinet/admin/AdminHomePage').then((m) => ({ default: m.AdminHomePage })));
const AdminUsersPage = lazy(() => import('./pages/cabinet/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })));
const AdminApplicationsPage = lazy(() => import('./pages/cabinet/admin/AdminApplicationsPage').then((m) => ({ default: m.AdminApplicationsPage })));
const AdminRulesPage = lazy(() => import('./pages/cabinet/admin/AdminRulesPage').then((m) => ({ default: m.AdminRulesPage })));

const CabinetShell = () => (
  <RequireAuth>
    <SettingsProvider>
      <CabinetLayout />
    </SettingsProvider>
  </RequireAuth>
);

const suspendedPage = (Component) => (
  <Suspense fallback={<p className="muted" style={{ padding: '2rem' }}>Загрузка…</p>}>
    <Component />
  </Suspense>
);

const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '*', element: <NotFoundPage /> }
    ]
  },
  {
    element: <AuthLayout />,
    children: [
      { path: '/login', element: <RedirectIfAuthed><LoginPage /></RedirectIfAuthed> },
      { path: '/register', element: <RedirectIfAuthed><RegisterPage /></RedirectIfAuthed> },
      { path: '/bootstrap', element: <BootstrapPage /> }
    ]
  },
  {
    path: '/cabinet',
    element: <CabinetShell />,
    children: [
      { index: true, element: <CabinetIndex /> },
      {
        path: 'user',
        element: <RequireRole allow={['user']}>{suspendedPage(UserHomePage)}</RequireRole>
      },
      {
        path: 'user/apply',
        element: <RequireRole allow={['user']}>{suspendedPage(UserApplyPage)}</RequireRole>
      },
      {
        path: 'artist',
        element: <RequireRole allow={['artist']}>{suspendedPage(ArtistHomePage)}</RequireRole>
      },
      {
        path: 'artist/upload',
        element: <RequireRole allow={['artist']}>{suspendedPage(ArtistUploadPage)}</RequireRole>
      },
      {
        path: 'artist/rules',
        element: <RequireRole allow={['artist']}>{suspendedPage(ArtistRulesPage)}</RequireRole>
      },
      {
        path: 'admin',
        element: <RequireRole allow={['admin']}>{suspendedPage(AdminHomePage)}</RequireRole>
      },
      {
        path: 'admin/users',
        element: <RequireRole allow={['admin']}>{suspendedPage(AdminUsersPage)}</RequireRole>
      },
      {
        path: 'admin/applications',
        element: <RequireRole allow={['admin']}>{suspendedPage(AdminApplicationsPage)}</RequireRole>
      },
      {
        path: 'admin/rules',
        element: <RequireRole allow={['admin']}>{suspendedPage(AdminRulesPage)}</RequireRole>
      }
    ]
  }
]);

export const AppRouter = () => <RouterProvider router={router} />;
