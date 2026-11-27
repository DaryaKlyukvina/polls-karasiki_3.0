import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, getTokens, onTokens, setTokens } from "../api/client";
import type { AuthResult, Profile } from "../api/types";

interface AuthState {
  profile: Profile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<Profile>;
  register: (data: { email: string; nickname: string; password: string; password_confirm: string }) => Promise<Profile>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
  setProfile: (p: Profile) => void;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(!!getTokens());

  const reload = useCallback(async () => {
    if (!getTokens()) {
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      setProfile(await api<Profile>("/users/me"));
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    // Неудачный refresh очищает токены — выходим из профиля на всех экранах.
    const off = onTokens((t) => {
      if (!t) setProfile(null);
    });
    return () => {
      off();
    };
  }, [reload]);

  const accept = (r: AuthResult) => {
    setTokens({ access: r.access, refresh: r.refresh });
    setProfile(r.profile);
    return r.profile;
  };

  const value = useMemo<AuthState>(
    () => ({
      profile,
      loading,
      login: async (email, password) => accept(await api<AuthResult>("/auth/login", { body: { email, password }, auth: false })),
      register: async (data) => accept(await api<AuthResult>("/auth/register", { body: data, auth: false })),
      logout: async () => {
        const t = getTokens();
        try {
          if (t) await api("/auth/logout", { body: { refresh: t.refresh } });
        } catch {
          /* сессия уже недействительна */
        }
        setTokens(null);
        setProfile(null);
      },
      reload,
      setProfile,
    }),
    [profile, loading, reload],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth вне AuthProvider");
  return v;
}

export const isStaff = (p: Profile | null) => !!p && (p.role === "moderator" || p.role === "admin");
