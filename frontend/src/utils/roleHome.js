export function getHomePathForRole(role) {
  if (role === 'super_admin') {
    return '/super-admin';
  }
  return '/dashboard';
}
