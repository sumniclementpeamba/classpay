import { useState, useEffect } from "react";
import type { User } from "../types";
import { getStoredUser, setStoredUser, clearTokens, getToken } from "../lib/auth";
import { api } from "../api/client";

export function useUser() {
  const [user, setUser] = useState<User | null>(() => getStoredUser<User>());
  const [loading, setLoading] = useState(!user && !!getToken());

  useEffect(() => {
    if (user || !getToken()) return;
    api.get<User>("/auth/me/")
      .then((r) => { setUser(r.data); setStoredUser(r.data); })
      .catch(() => { clearTokens(); setUser(null); })
      .finally(() => setLoading(false));
  }, [user]);

  function logout() {
    clearTokens();
    setUser(null);
    window.location.href = "/login";
  }

  return { user, setUser, loading, logout };
}