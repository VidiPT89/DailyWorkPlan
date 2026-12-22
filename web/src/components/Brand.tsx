import type { CSSProperties, ReactNode } from 'react'
import { colour } from '@/lib/palette'

/** Gives everything inside it the colour chosen by the business. */
export function Brand({ accent, lang, children }: { accent: string; lang: string; children: ReactNode }) {
  const c = colour(accent)
  return <div lang={lang} className="brand" style={{ '--brand-light': c.light, '--brand-dark': c.dark } as CSSProperties}>{children}</div>
}
