import type { ApiResponse, AuthLoginPayload, AuthRegisterPayload, AuthUser } from '@portofa/shared';

export function useAuth() {
  const apiBase = useApiBase();
  const user = useState<AuthUser | null>('portofa-user', () => null);
  const authReady = useState<boolean>('portofa-auth-ready', () => false);

  async function fetchMe() {
    try {
      const res = await $fetch<ApiResponse<AuthUser>>(`${apiBase}/auth/me`, {
        credentials: 'include',
      });
      user.value = res.success ? res.data : null;
    } catch {
      user.value = null;
    } finally {
      authReady.value = true;
    }
    return user.value;
  }

  async function login(payload: AuthLoginPayload) {
    const res = await $fetch<ApiResponse<{ user: AuthUser }>>(`${apiBase}/auth/login`, {
      method: 'POST',
      body: payload,
      credentials: 'include',
    });
    user.value = res.data.user;
    authReady.value = true;
    return res.data.user;
  }

  async function register(payload: AuthRegisterPayload) {
    const res = await $fetch<ApiResponse<{ user: AuthUser }>>(`${apiBase}/auth/register`, {
      method: 'POST',
      body: payload,
      credentials: 'include',
    });
    user.value = res.data.user;
    authReady.value = true;
    return res.data.user;
  }

  async function logout() {
    try {
      await $fetch(`${apiBase}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      user.value = null;
    }
  }

  async function updateProfile(payload: { name: string; bio?: string; portfolioUrl?: string; avatarUrl?: string | null }) {
    const res = await $fetch<ApiResponse<AuthUser>>(`${apiBase}/auth/me`, {
      method: 'PATCH',
      body: payload,
      credentials: 'include',
    });
    user.value = res.data;
    return res.data;
  }

  return { user, authReady, fetchMe, login, register, logout, updateProfile };
}
