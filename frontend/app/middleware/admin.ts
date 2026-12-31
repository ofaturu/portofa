export default defineNuxtRouteMiddleware(async () => {
  const { user, authReady, fetchMe } = useAuth();
  if (!authReady.value || !user.value) {
    await fetchMe();
  }
  if (!user.value || user.value.role !== 'admin') {
    return navigateTo('/');
  }
});
