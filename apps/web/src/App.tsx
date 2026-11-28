import { Suspense, lazy, type ReactElement } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router';
import { useTranslation } from 'react-i18next';
import Layout from './components/Layout.tsx';
import { loadSession } from './auth/session.ts';
import { buttonClass } from './components/ui/buttonClass.ts';

function RequireSignedIn({ children }: { children: ReactElement }) {
  const session = loadSession();
  return session ? children : <Navigate to="/register" replace />;
}

const HomePage = lazy(() => import('./pages/HomePage.tsx'));
const OrganizationsPage = lazy(() => import('./pages/OrganizationsPage.tsx'));
const OrganizationDetailPage = lazy(
  () => import('./pages/OrganizationDetailPage.tsx')
);
const ProgramDetailPage = lazy(() => import('./pages/ProgramDetailPage.tsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.tsx'));
const ConfirmEmailPage = lazy(() => import('./pages/ConfirmEmailPage.tsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.tsx'));
const ProfilePage = lazy(() => import('./pages/ProfilePage.tsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.tsx'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage.tsx'));
const ReviewDecisionPage = lazy(() => import('./pages/ReviewDecisionPage.tsx'));
const ReviewQueuePage = lazy(() => import('./pages/ReviewQueuePage.tsx'));
const VerificationStatusPage = lazy(
  () => import('./pages/VerificationStatusPage.tsx')
);
const VerificationSubmitPage = lazy(
  () => import('./pages/VerificationSubmitPage.tsx')
);
const AdminOrganizationManagePage = lazy(
  () => import('./pages/AdminOrganizationManagePage.tsx')
);
const AdminOrganizationNewPage = lazy(
  () => import('./pages/AdminOrganizationNewPage.tsx')
);
const AdminOrganizationsPage = lazy(
  () => import('./pages/AdminOrganizationsPage.tsx')
);
const OfferDetailPage = lazy(() => import('./pages/OfferDetailPage.tsx'));
const ScholarshipDetailPage = lazy(
  () => import('./pages/ScholarshipDetailPage.tsx')
);
const OpportunitiesPage = lazy(() => import('./pages/OpportunitiesPage.tsx'));
const ProgramSearchPage = lazy(() => import('./pages/ProgramSearchPage.tsx'));
const FavoritesPage = lazy(() => import('./pages/FavoritesPage.tsx'));
const RecommendationsPage = lazy(
  () => import('./pages/RecommendationsPage.tsx')
);
const AdminScholarshipsPage = lazy(
  () => import('./pages/AdminScholarshipsPage.tsx')
);
const OrganizationOffersManagePage = lazy(
  () => import('./pages/OrganizationOffersManagePage.tsx')
);
const OrganizationScholarshipsManagePage = lazy(
  () => import('./pages/OrganizationScholarshipsManagePage.tsx')
);
const MyOrganizationPage = lazy(() => import('./pages/MyOrganizationPage.tsx'));
const DashboardPage = lazy(() => import('./pages/DashboardPage.tsx'));

function Fallback() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 text-sm text-ink-500">
      Loading...
    </div>
  );
}

function NotFound() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto flex max-w-6xl flex-col items-center px-4 py-24 text-center sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
        404
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
        {t('common.pageNotFound')}
      </h1>
      <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
        {t('common.pageNotFoundDesc')}
      </p>
      <Link to="/" className={buttonClass('primary', 'md', 'mt-6')}>
        {t('common.goHome')}
      </Link>
    </section>
  );
}

export default function App() {
  return (
    <Suspense fallback={<Fallback />}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/organizations" element={<OrganizationsPage />} />
          <Route
            path="/organizations/:slug"
            element={
              <RequireSignedIn>
                <OrganizationDetailPage />
              </RequireSignedIn>
            }
          />
          <Route
            path="/organizations/:slug/programs/:programSlug"
            element={
              <RequireSignedIn>
                <ProgramDetailPage />
              </RequireSignedIn>
            }
          />
          <Route
            path="/organizations/:slug/offers/:offerSlug"
            element={
              <RequireSignedIn>
                <OfferDetailPage />
              </RequireSignedIn>
            }
          />
          <Route
            path="/opportunities"
            element={
              <RequireSignedIn>
                <OpportunitiesPage />
              </RequireSignedIn>
            }
          />
          <Route
            path="/offers"
            element={<Navigate to="/opportunities?tab=offers" replace />}
          />
          <Route
            path="/scholarships"
            element={<Navigate to="/opportunities?tab=scholarships" replace />}
          />
          <Route
            path="/scholarships/:slug"
            element={
              <RequireSignedIn>
                <ScholarshipDetailPage />
              </RequireSignedIn>
            }
          />
          <Route
            path="/search"
            element={
              <RequireSignedIn>
                <ProgramSearchPage />
              </RequireSignedIn>
            }
          />
          <Route
            path="/favorites"
            element={
              <RequireSignedIn>
                <FavoritesPage />
              </RequireSignedIn>
            }
          />
          <Route
            path="/recommendations"
            element={
              <RequireSignedIn>
                <RecommendationsPage />
              </RequireSignedIn>
            }
          />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/confirm-email" element={<ConfirmEmailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/uploads" element={<Navigate to="/profile" replace />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route
            path="/verification/submit"
            element={<VerificationSubmitPage />}
          />
          <Route
            path="/verification/status"
            element={<VerificationStatusPage />}
          />
          <Route
            path="/verification/notifications"
            element={<NotificationsPage />}
          />
          <Route path="/review" element={<ReviewQueuePage />} />
          <Route path="/review/:id" element={<ReviewDecisionPage />} />
          <Route
            path="/admin/organizations"
            element={<AdminOrganizationsPage />}
          />
          <Route
            path="/admin/organizations/new"
            element={<AdminOrganizationNewPage />}
          />
          <Route
            path="/admin/organizations/:slug/manage"
            element={<AdminOrganizationManagePage />}
          />
          <Route
            path="/admin/organizations/:slug/offers"
            element={<OrganizationOffersManagePage />}
          />
          <Route
            path="/admin/organizations/:slug/scholarships"
            element={<OrganizationScholarshipsManagePage />}
          />
          <Route
            path="/admin/scholarships"
            element={<AdminScholarshipsPage />}
          />
          <Route
            path="/admin/my-organization"
            element={<MyOrganizationPage />}
          />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
