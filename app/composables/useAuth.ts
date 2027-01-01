export interface AuthUser {
  id: number;
  username: string;
  displayName: string | null;
}

export function useAuth() {
  const user = useState<AuthUser | null>('kasio:user', () => null);

  async function login(username: string, password: string) {
    const res = await $fetch<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: { username, password },
    });
    user.value = res.user;
    return res.user;
  }

  async function register(username: string, password: string, displayName?: string) {
    const res = await $fetch<{ user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: { username, password, displayName: displayName || undefined },
    });
    user.value = res.user;
    return res.user;
  }

  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' });
    user.value = null;
    useProgress().reset();
  }

  async function refresh() {
    const res = await $fetch<{ user: AuthUser | null }>('/api/auth/me');
    user.value = res.user;
    return res.user;
  }

  return {
    user,
    isLoggedIn: computed(() => Boolean(user.value)),
    login,
    register,
    logout,
    refresh,
  };
}
