import { defineStore } from "pinia";
import { computed, ref } from "vue";
import * as authApi from "./api/auth.api";
import type { AuthUser } from "./api/auth.api";
import type { UserRole } from "../../types/auth";
import { setAccessToken, refreshAccessToken } from "../../api/http";

function loadUser(): AuthUser | null {
  try {
    return JSON.parse(localStorage.getItem("user") ?? "null");
  } catch {
    return null;
  }
}

export const useAuthStore = defineStore("auth", () => {
  // nettoyage de l'ancien système
  localStorage.removeItem("token");

  const user = ref<AuthUser | null>(loadUser());
  const ready = ref(false); // true une fois la session restaurée (ou échouée)
  const isAuthenticated = computed(() => !!user.value);

  function setSession(accessToken: string, authUser: AuthUser) {
    setAccessToken(accessToken);
    user.value = authUser;
    localStorage.setItem("user", JSON.stringify(authUser));
  }

  function clearSession() {
    setAccessToken(null);
    user.value = null;
    localStorage.removeItem("user");
  }

  // à appeler une seule fois au démarrage, avant le premier guard
  let initPromise: Promise<void> | null = null;
  function init() {
    initPromise ??= (async () => {
      if (user.value) {
        try {
          setAccessToken(await refreshAccessToken());
        } catch {
          clearSession();
        }
      }
      ready.value = true;
    })();
    return initPromise;
  }

  async function login(email: string, password: string, role: UserRole) {
    const res = await authApi.login(email, password, role);
    setSession(res.accessToken, res.user);
    return res.user;
  }

  async function resetPassword(resetToken: string, password: string) {
    const res = await authApi.resetPassword(resetToken, password);
    setSession(res.accessToken, res.user);
    return res.user;
  }

  async function logout() {
    try {
      await authApi.logout();
    } finally {
      clearSession();
    }
  }

  return { user, ready, isAuthenticated, init, login, resetPassword, setSession, logout };
});