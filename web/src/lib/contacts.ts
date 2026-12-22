/** Reads a list of clients from a CSV file or from cells copied from a spreadsheet. */
export type Contact = { name: string; email: string; phone: string }

const EMAIL = /[^\s<>,;"]+@[^\s<>,;"]+\.[^\s<>,;"]+/
const PHONE = /\+?\d[\d\s().-]{4,}\d/
const plain = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** Cells may be in quotes and have line breaks inside. */
function table(text: string): string[][] {
  const first = text.split('\n').find((l) => l.trim()) ?? ''
  const separator = ['\t', ';', ','].map((s) => [s, first.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const lines: string[][] = [['']]
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i], line = lines.at(-1)!
    if (c === '"' && quoted && text[i + 1] === '"') { line[line.length - 1] += c; i++ }
    else if (c === '"' && (quoted || !line.at(-1)!.trim())) quoted = !quoted
    else if (c === separator && !quoted) line.push('')
    else if (c === '\n' && !quoted) lines.push([''])
    else if (c !== '\r') line[line.length - 1] += c
  }
  return lines.map((l) => l.map((c) => c.replace(/\s+/g, ' ').trim())).filter((l) => l.some(Boolean))
}

/** Which column has what, from the titles that Excel, Google and Outlook lists usually have. */
function columns(titles: string[]) {
  const names = titles.map(plain)
  const where = (is: RegExp) => names.flatMap((n, i) => (is.test(n) && !/type|label|tipo|etiqueta/.test(n) ? [i] : []))
  return {
    full: where(/^(nome completo|full name|display name|cliente|client|customer|nome do cliente|name)$/),
    first: where(/^(nome|nome proprio|primeiro nome|first name|given name)$/), last: where(/^(apelido|sobrenome|ultimo nome|last name|family name|surname)$/),
    email: where(/e-?mail/), phone: where(/^(.*\b)?(phone|mobile|telefone|telemovel|tel|tlm|contacto)\b/),
  }
}

export function readContacts(text: string): Contact[] {
  const lines = table(text.replace(/^\ufeff/, ''))
  if (!lines.length) return []
  const at = columns(lines[0])
  // A first line of titles is never a client, even when it has no column for the name.
  const header = Object.values(at).some((c) => c.length) && !lines[0].some((c) => EMAIL.test(c) || PHONE.test(c))
  const titled = header && [at.full, at.first].some((c) => c.length)
  const seen = new Set<string>()
  return (header ? lines.slice(1) : lines).flatMap((cells) => {
    const pick = (list: number[]) => list.map((i) => cells[i]).find(Boolean) ?? ''
    let name: string, email: string, phone: string
    if (titled) [name, email, phone] = [pick(at.full) || [pick(at.first), pick(at.last)].filter(Boolean).join(' '), pick(at.email), pick(at.phone)]
    else {
      const all = cells.join('\t')
      email = all.match(EMAIL)?.[0] ?? ''
      phone = all.replace(email, '').match(PHONE)?.[0] ?? ''
      name = all.replace(email, '').replace(phone, '').split('\t').map((c) => c.replace(/^[\s<>,;-]+|[\s<>,;-]+$/g, '')).find(Boolean) ?? ''
    }
    const contact = { name: name.slice(0, 80).trim(), email: (email.match(EMAIL)?.[0] ?? '').toLowerCase(), phone: phone.slice(0, 40).trim() }
    const key = contact.email || `${contact.name.toLowerCase()}|${contact.phone}`
    if (!contact.name || seen.has(key)) return []
    seen.add(key)
    return [contact]
  })
}

const PORTUGAL = ['Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores']
/** Opens a chat with the message already written. Null when the country of the number is not known. The iOS app does the same. */
export function whatsapp(phone: string, timeZone: string, text = ''): string | null {
  const digits = phone.replace(/\D/g, '')
  const number = phone.trim().startsWith('+') ? digits : digits.startsWith('00') ? digits.slice(2) : PORTUGAL.includes(timeZone) && /^9\d{8}$/.test(digits) ? `351${digits}` : ''
  return number.length >= 8 && number.length <= 15 ? `https://wa.me/${number}${text && `?text=${encodeURIComponent(text)}`}` : null
}
