import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { loadSession, type StoredSession } from '../auth/session.ts';

/** Keep protected pages honest when a session expires between navigations. */
export function useRequireSession(): StoredSession | null {
  const session = loadSession();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!session) {
      navigate('/login', {
        replace: true,
        state: { from: location.pathname },
      });
    }
  }, [session, navigate, location.pathname]);

  return session;
}
