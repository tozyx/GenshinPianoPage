const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export function sitePath(path: string): string {
  return base + '/' + path.replace(/^\//, '');
}

export function pagePath(pathname: string): string {
  if (pathname === base) return '/';
  const path = pathname.startsWith(base + '/') ? pathname.slice(base.length) : pathname;
  return path === '/404/' ? '/404.html' : path;
}

export function alternatePagePath(path: string, locale: 'zh' | 'en'): string {
  if (path === '/404.html') return '/en/404/';
  if (path === '/en/404/') return '/404.html';
  return locale === 'en' ? path.replace(/^\/en(?=\/|$)/, '') || '/' : '/en' + path;
}
