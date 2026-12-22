import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readContacts, whatsapp } from '../src/lib/contacts.ts'

const ana = { name: 'Ana Silva', email: 'ana@example.com', phone: '912 345 678' }

test('reads lists from Excel, Google and Outlook, whatever the order', () => {
  assert.deepEqual(readContacts('Nome;Telemóvel;E-mail\r\nAna Silva;912 345 678;Ana@Example.com\r\n;;\r\n'), [ana])
  assert.deepEqual(readContacts('\ufeffFirst Name,Last Name,E-mail 1 - Label,E-mail 1 - Value,Phone 1 - Label,Phone 1 - Value\nAna,Silva,* Home,ana@example.com,Mobile,912 345 678'), [ana])
  assert.deepEqual(readContacts('Name,Given Name,Family Name,E-mail Address,Mobile Phone\nAna Silva,Ana,Silva,ana@example.com,912 345 678'), [ana])
  assert.deepEqual(readContacts('Nome\tApelido\tTelefone\nAna\tSilva\t912 345 678'), [{ ...ana, email: '' }])
  // Google puts the phonetic name before the phone.
  assert.deepEqual(readContacts('First Name,Last Name,Phonetic First Name,Phone 1 - Value,E-mail 1 - Value\nAna,Silva,Ana,912 345 678,ana@example.com'), [ana])
  // Titles without a name column are not a client called "Email".
  assert.deepEqual(readContacts('Email,Phone\nana@example.com,912 345 678'), [])
})

test('reads lists without titles, quotes and one client per line', () => {
  assert.deepEqual(readContacts('ana@example.com\tAna Silva\t912 345 678'), [ana])
  assert.deepEqual(readContacts('Ana Silva 912 345 678\nRui'), [{ ...ana, email: '' }, { name: 'Rui', email: '', phone: '' }])
  assert.deepEqual(readContacts('"Silva, ""Ana""\nMaria",912345678'), [{ name: 'Silva, "Ana" Maria', email: '', phone: '912345678' }])
})

test('the same client twice counts once and lines without a name are left out', () => {
  assert.equal(readContacts('Nome;Email\nAna;a@example.com\nAna Silva;A@example.com\n;b@example.com').length, 1)
  assert.deepEqual(readContacts(' \n'), [])
})

test('WhatsApp only when the country of the number is known', () => {
  assert.equal(whatsapp('912 345 678', 'Europe/Lisbon'), 'https://wa.me/351912345678')
  assert.equal(whatsapp('+44 7700 900123', 'Europe/Lisbon', 'Olá & até já'), 'https://wa.me/447700900123?text=Ol%C3%A1%20%26%20at%C3%A9%20j%C3%A1')
  assert.equal(whatsapp('0034 600 123 456', 'Europe/Lisbon'), 'https://wa.me/34600123456')
  assert.equal(whatsapp('214 000 000', 'Europe/Lisbon'), null)
  assert.equal(whatsapp('912345678', 'Europe/London'), null)
})
