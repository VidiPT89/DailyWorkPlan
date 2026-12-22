/** Names that belong to the site itself. */
const RESERVED = new Set(['api', 'app', 'login', 'signup', 'forgot', 'reset', 'cancel', 'manage', 'admin', 'privacy', 'terms', 'support', 'help', 'about', 'pricing', 'blog', 'www'])

export function slugify(name: string): string {
  const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50).replace(/-$/, '')
  return RESERVED.has(slug) ? `${slug}-1` : slug
}
