import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  getMyVerificationNotifications,
  getMyVerificationUnreadCount,
  markAllVerificationNotificationsRead,
  markVerificationNotificationRead,
  getProfile,
  logout,
} from '../api/client.ts';
import type { StoredSession } from '../auth/session.ts';
import { clearSession, loadSession } from '../auth/session.ts';
import { SUPPORTED_LOCALES, normalizeLocale } from '../i18n/index.ts';
import { BellIcon, ChevronDownIcon, CloseIcon, MenuIcon } from './ui/Icons.tsx';
import Logo from './ui/Logo.tsx';
import ThemeToggle from './ui/ThemeToggle.tsx';
import { buttonClass } from './ui/buttonClass.ts';

type Role = string | undefined;
type NavItem = { to: string; label: string; end?: boolean };
type NavGroup = { label: string; items: NavItem[] };

const PLATFORM_ROLES = new Set(['SUPER_ADMINISTRATOR', 'PLATFORM_STAFF']);
const REVIEW_ROLES = new Set([
  'SUB_ADMINISTRATOR',
  'PLATFORM_STAFF',
  'SUPER_ADMINISTRATOR',
  'ADVISER',
]);
const ORG_ROLES = new Set(['UNIVERSITY_EMPLOYEE']);
const PRIVILEGED_HOME_ROLES = new Set([
  'SUPER_ADMINISTRATOR',
  'PLATFORM_STAFF',
  'SUB_ADMINISTRATOR',
  'UNIVERSITY_EMPLOYEE',
]);

function isPlatform(role: Role) {
  return !!role && PLATFORM_ROLES.has(role);
}
function isPrivilegedHome(role: Role) {
  return !!role && PRIVILEGED_HOME_ROLES.has(role);
}
function canReview(role: Role) {
  return !!role && REVIEW_ROLES.has(role);
}

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return [
    'rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap',
    isActive
      ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200'
      : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-white/10 dark:hover:text-white',
  ].join(' ');
}
function menuLinkClass({ isActive }: { isActive: boolean }): string {
  return [
    'flex items-center rounded-xl px-3 py-2 text-sm font-medium transition-colors',
    isActive
      ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200'
      : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-white/10 dark:hover:text-white',
  ].join(' ');
}
const iconBtn =
  'inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink-700 hover:bg-ink-100 dark:text-ink-200 dark:hover:bg-white/10 relative';
const panelClass =
  'absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-ink-200/70 bg-white p-2 shadow-lg dark:border-white/10 dark:bg-ink-900';

function buildNav(
  session: StoredSession | null,
  t: (k: string) => string
): { primary: NavItem[]; groups: NavGroup[] } {
  const role = session?.account.role;
  const primary: NavItem[] = [];
  const groups: NavGroup[] = [];

  if (!session) {
    primary.push(
      { to: '/', label: t('nav.home'), end: true },
      { to: '/organizations', label: t('nav.organizations') }
    );
    return { primary, groups };
  }

  if (isPrivilegedHome(role)) {
    primary.push({ to: '/dashboard', label: t('nav.dashboard'), end: true });
  } else {
    primary.push({ to: '/', label: t('nav.home'), end: true });
  }

  // Discovery - students get full discovery; privileged roles get compact discover dropdown
  const discoverItems: NavItem[] = [
    { to: '/organizations', label: t('nav.organizations') },
    { to: '/search', label: t('nav.programs') },
    { to: '/opportunities', label: t('nav.opportunities') },
  ];
  if (role === 'STUDENT' || role === 'ADVISER') {
    primary.push(...discoverItems);
  } else if (isPrivilegedHome(role)) {
    groups.push({ label: t('nav.discover'), items: discoverItems });
  }

  if (ORG_ROLES.has(role || '')) {
    primary.push({
      to: '/admin/my-organization',
      label: t('nav.myOrganization'),
    });
  }
  if (isPlatform(role)) {
    primary.push({
      to: '/admin/organizations',
      label: t('nav.adminOrganizations'),
    });
    primary.push({
      to: '/admin/scholarships',
      label: t('nav.adminScholarships'),
    });
  }
  if (canReview(role) && role !== 'UNIVERSITY_EMPLOYEE') {
    primary.push({ to: '/review', label: t('nav.review') });
  }
  return { primary, groups };
}

function DiscoverDropdown({ group }: { group: NavGroup }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onDown(e: PointerEvent) {
      if (open && !ref.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-medium text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-white/10"
      >
        {group.label}
        <ChevronDownIcon
          className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div className={panelClass} role="group" aria-label={group.label}>
          {group.items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={menuLinkClass}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { t, i18n } = useTranslation();
  const [session, setSession] = useState<StoredSession | null>(() =>
    loadSession()
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [displayName, setDisplayName] = useState<string>('');
  const [notifCount, setNotifCount] = useState(0);
  const [notifications, setNotifications] = useState<
    Array<{
      id: string;
      title: string;
      body: string;
      type: string;
      readAt: string | null;
    }>
  >([]);
  const desktopAccountRef = useRef<HTMLDivElement>(null);
  const mobileAccountRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const role = session?.account.role;

  const refresh = useCallback(() => setSession(loadSession()), []);
  useEffect(() => {
    refresh();
    setMenuOpen(false);
    setAccountOpen(false);
    setBellOpen(false);
  }, [location, refresh]);

  useEffect(() => {
    if (!session) {
      setDisplayName('');
      setNotifCount(0);
      setNotifications([]);
      return;
    }
    let active = true;
    getProfile(session.tokens.accessToken)
      .then((p) => {
        if (!active) return;
        const name = [p.firstName, p.lastName].filter(Boolean).join(' ').trim();
        setDisplayName(name || session.account.email);
      })
      .catch(() => {
        if (active) setDisplayName(session.account.email);
      });
    Promise.all([
      getMyVerificationNotifications(session.tokens.accessToken),
      getMyVerificationUnreadCount(session.tokens.accessToken).catch(() => ({
        count: 0,
      })),
    ])
      .then(([rows, unread]) => {
        if (!active) return;
        setNotifications(
          rows.slice(0, 5).map((r) => ({
            id: r.id,
            title: r.title,
            body: r.body,
            type: r.type,
            readAt: r.readAt,
          }))
        );
        setNotifCount(unread.count);
      })
      .catch(() => {
        if (active) {
          setNotifCount(0);
          setNotifications([]);
        }
      });
    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (
        accountOpen &&
        !desktopAccountRef.current?.contains(target) &&
        !mobileAccountRef.current?.contains(target)
      )
        setAccountOpen(false);
      if (bellOpen && !bellRef.current?.contains(target)) setBellOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setAccountOpen(false);
        setBellOpen(false);
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [accountOpen, bellOpen]);

  async function handleLogout() {
    if (!session) return;
    try {
      await logout(session.tokens.accessToken, session.tokens.refreshToken);
    } catch {
      /* ignore */
    }
    clearSession();
    refresh();
    setMenuOpen(false);
    setAccountOpen(false);
    navigate('/');
  }

  const { primary, groups } = buildNav(session, t);
  const locale = normalizeLocale(i18n.resolvedLanguage || i18n.language);
  const reduceMotion = useReducedMotion();
  const showFavorites = role === 'STUDENT';

  const LangSelector = ({ className = '' }: { className?: string }) => (
    <label className={`inline-flex items-center gap-2 text-sm ${className}`}>
      <span className="sr-only">{t('nav.language')}</span>
      <select
        aria-label={t('nav.language')}
        value={locale}
        onChange={(e) => void i18n.changeLanguage(e.target.value)}
        className="rounded-xl border border-ink-200 bg-white px-2 py-1.5 text-sm dark:border-white/10 dark:bg-ink-900"
      >
        {SUPPORTED_LOCALES.map((l) => (
          <option key={l} value={l}>
            {l.toUpperCase()}
          </option>
        ))}
      </select>
    </label>
  );

  const AccountMenuLinks = () => (
    <>
      <NavLink to="/profile" className={menuLinkClass}>
        {t('nav.profile')}
      </NavLink>
      {showFavorites && (
        <NavLink to="/favorites" className={menuLinkClass}>
          {t('nav.favorites')}
        </NavLink>
      )}
      <NavLink to="/verification/notifications" className={menuLinkClass}>
        {t('nav.notifications')}
        {notifCount > 0 ? ` (${notifCount})` : ''}
      </NavLink>
      <NavLink to="/settings" className={menuLinkClass}>
        {t('nav.settings')}
      </NavLink>
      <div
        className="my-2 h-px bg-ink-200 dark:bg-white/10"
        aria-hidden="true"
      />
      <div className="flex items-center justify-between rounded-xl px-3 py-1.5">
        <span className="text-sm font-medium text-ink-700 dark:text-ink-200">
          {t('nav.theme')}
        </span>
        <ThemeToggle />
      </div>
      <button
        type="button"
        onClick={handleLogout}
        className="flex w-full items-center rounded-xl px-3 py-2 text-left text-sm font-medium text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-white/10"
      >
        {t('nav.logout')}
      </button>
    </>
  );

  return (
    <div className="flex min-h-screen flex-col text-ink-900 transition-colors dark:text-ink-100">
      <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 rounded-2xl border border-ink-200 bg-white/95 px-4 shadow-md backdrop-blur-md dark:border-white/10 dark:bg-ink-900/70 dark:shadow-sm">
          <Logo />
          <nav
            className="hidden items-center gap-1 lg:flex"
            aria-label="Primary"
          >
            {primary.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={navLinkClass}
              >
                {item.label}
              </NavLink>
            ))}
            {groups.map((g) => (
              <DiscoverDropdown key={g.label} group={g} />
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <LangSelector />
            {session ? (
              <>
                <div className="relative" ref={bellRef}>
                  <button
                    type="button"
                    className={iconBtn}
                    aria-label={t('nav.notifications')}
                    aria-expanded={bellOpen}
                    onClick={() => {
                      setBellOpen((o) => !o);
                      setAccountOpen(false);
                    }}
                  >
                    <BellIcon className="h-5 w-5" />
                    {notifCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 min-w-[1.1rem] rounded-full bg-brand-600 px-1 text-[10px] font-bold leading-4 text-white">
                        {notifCount > 99 ? '99+' : notifCount}
                      </span>
                    )}
                  </button>
                  {bellOpen && (
                    <div
                      className={panelClass}
                      role="group"
                      aria-label={t('nav.notifications')}
                    >
                      <div className="px-3 py-2 flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold">
                            {t('nav.notifications')}
                          </p>
                          <p className="text-xs text-ink-500">
                            {t('notifications.latestNote')}
                          </p>
                        </div>
                        {notifCount > 0 && session && (
                          <button
                            type="button"
                            className="text-xs text-brand-600 hover:underline"
                            onClick={async () => {
                              await markAllVerificationNotificationsRead(
                                session.tokens.accessToken
                              );
                              setNotifCount(0);
                              setNotifications((prev) =>
                                prev.map((x) => ({
                                  ...x,
                                  readAt: x.readAt ?? new Date().toISOString(),
                                }))
                              );
                            }}
                          >
                            {t('notifications.markAllRead')}
                          </button>
                        )}
                      </div>
                      <div className="max-h-72 overflow-auto">
                        {notifications.length === 0 ? (
                          <p className="px-3 py-2 text-sm text-ink-500">
                            {t('common.empty')}
                          </p>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              className={`w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-ink-50 dark:hover:bg-white/5 ${!n.readAt ? 'bg-brand-50/50 dark:bg-brand-500/10' : ''}`}
                              onClick={async () => {
                                if (!session || n.readAt) return;
                                await markVerificationNotificationRead(
                                  session.tokens.accessToken,
                                  n.id
                                );
                                setNotifications((prev) =>
                                  prev.map((x) =>
                                    x.id === n.id
                                      ? {
                                          ...x,
                                          readAt: new Date().toISOString(),
                                        }
                                      : x
                                  )
                                );
                                setNotifCount((c) => Math.max(0, c - 1));
                              }}
                            >
                              <p className="font-medium">
                                {!n.readAt ? '• ' : ''}
                                {n.title}
                              </p>
                              <p className="line-clamp-2 text-ink-500 dark:text-ink-400">
                                {n.body}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                      <NavLink
                        to="/verification/notifications"
                        className={menuLinkClass({ isActive: false })}
                        onClick={() => setBellOpen(false)}
                      >
                        {t('common.view')}
                      </NavLink>
                    </div>
                  )}
                </div>
                <div className="relative" ref={desktopAccountRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen((o) => !o);
                      setBellOpen(false);
                    }}
                    aria-expanded={accountOpen}
                    className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-white/10"
                  >
                    <span className="max-w-[160px] truncate">
                      {displayName || session.account.email}
                    </span>
                    <ChevronDownIcon
                      className={`h-4 w-4 transition-transform ${accountOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {accountOpen && (
                    <div
                      className={panelClass}
                      role="group"
                      aria-label={t('nav.account')}
                    >
                      <AccountMenuLinks />
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className={buttonClass('secondary', 'sm')}>
                  {t('nav.login')}
                </Link>
                <Link to="/register" className={buttonClass('primary', 'sm')}>
                  {t('nav.register')}
                </Link>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5 md:hidden">
            <LangSelector />
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              className={iconBtn}
            >
              {menuOpen ? (
                <CloseIcon className="h-5 w-5" />
              ) : (
                <MenuIcon className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
        {menuOpen && (
          <div className="mx-auto mt-2 max-w-6xl rounded-2xl border border-ink-200/70 bg-white p-3 shadow-lg lg:hidden dark:border-white/10 dark:bg-ink-900">
            <nav className="flex flex-col gap-1" aria-label="Mobile">
              {primary.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={navLinkClass}
                >
                  {item.label}
                </NavLink>
              ))}
              {groups.map((g) => (
                <div key={g.label} className="pt-1">
                  <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-400">
                    {g.label}
                  </p>
                  {g.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={navLinkClass}
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              ))}
            </nav>
            {session ? (
              <div
                className="mt-3 border-t border-ink-200 pt-3 dark:border-white/10"
                ref={mobileAccountRef}
              >
                <div className="px-3 py-2 text-sm font-medium text-ink-700 dark:text-ink-200">
                  {displayName || session.account.email}
                </div>
                <AccountMenuLinks />
              </div>
            ) : (
              <div className="mt-3 flex gap-2 border-t border-ink-200 pt-3 dark:border-white/10">
                <Link to="/login" className={buttonClass('secondary', 'sm')}>
                  {t('nav.login')}
                </Link>
                <Link to="/register" className={buttonClass('primary', 'sm')}>
                  {t('nav.register')}
                </Link>
              </div>
            )}
          </div>
        )}
      </header>
      <main className="flex-1">
        <motion.div
          key={location.pathname}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeOut' }}
        >
          <Outlet />
        </motion.div>
      </main>
      <footer className="border-t border-ink-200/70 py-8 dark:border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-sm text-ink-500 sm:flex-row sm:px-6 dark:text-ink-400">
          <p>© {new Date().getFullYear()} S.I.T — Study In Tunisia</p>
          <p>{t('app.tagline')}</p>
        </div>
      </footer>
    </div>
  );
}
