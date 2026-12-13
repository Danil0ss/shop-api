import { useEffect, useState } from 'react';
import { confirmEmail, getProfile, login, logout, register, resendCode, updateProfile } from '../api';

export function useSession() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const expired = () => setUser(null);
    window.addEventListener('shop:session-expired', expired);

    getProfile(controller.signal)
      .then(setUser)
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setReady(true); });

    return () => {
      controller.abort();
      window.removeEventListener('shop:session-expired', expired);
    };
  }, []);

  return {
    user,
    ready,
    requestCode(form, isRegistering) {
      return isRegistering ? register(form) : login(form);
    },
    resendCode,
    async confirmEmail(challengeId, code) {
      setUser(await confirmEmail(challengeId, code));
    },
    async saveName(name) {
      setUser(await updateProfile(name));
    },
    async signOut() {
      await logout();
      setUser(null);
    }
  };
}
