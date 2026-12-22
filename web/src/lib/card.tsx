import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'

export const CARD = { width: 1200, height: 630 }

/** The picture that shows up when a link is shared and there is no photo. */
export async function drawCard(title: string, text: string, colour: string) {
  const logo = `data:image/png;base64,${await readFile(join(process.cwd(), 'src/assets/logo.png'), 'base64')}`
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 80, background: colour, color: '#fff' }}>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img src={logo} width={200} height={200} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', fontSize: title.length > 24 ? 72 : 100, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.05 }}>{title}</div>
        <div style={{ display: 'flex', fontSize: 40, opacity: 0.85 }}>{text}</div>
      </div>
    </div>, CARD)
}
