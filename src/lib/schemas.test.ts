import { describe, expect, it } from 'vitest'
import i18n from './i18n'
import { boundsSchema, firstError, formatSchema, requiredSchema, validGreekVat, validIban, validPhone } from './schemas'

describe('Greek VAT number (ΑΦΜ)', () => {
  it('accepts a number whose check digit matches', () => {
    expect(validGreekVat('123456783')).toBe(true)
    expect(validGreekVat('090000045')).toBe(true)
  })

  it('rejects a wrong check digit, wrong length or letters', () => {
    expect(validGreekVat('123456789')).toBe(false)
    expect(validGreekVat('12345678')).toBe(false)
    expect(validGreekVat('1234567830')).toBe(false)
    expect(validGreekVat('12345678A')).toBe(false)
  })

  it('treats a remainder of 10 as check digit 0', () => {
    // 0*256 … 0*4 + 5*2 = 10 → 10 % 11 = 10 → 0
    expect(validGreekVat('000000050')).toBe(true)
  })
})

describe('IBAN (ibantools)', () => {
  it('accepts valid IBANs, with spaces and in lower case', () => {
    expect(validIban('GR1601101250000000012300695')).toBe(true)
    expect(validIban('gr16 0110 1250 0000 0001 2300 695')).toBe(true)
    expect(validIban('DE89370400440532013000')).toBe(true)
  })

  it('rejects a wrong checksum, length or country', () => {
    expect(validIban('GR1601101250000000012300696')).toBe(false)
    expect(validIban('GR160110125000000001230069')).toBe(false)
    expect(validIban('XX1601101250000000012300695')).toBe(false)
  })
})

describe('phone numbers (libphonenumber-js)', () => {
  it('reads numbers without a country code as Greek', () => {
    expect(validPhone('210-123-4567')).toBe(true)
    expect(validPhone('6912345678')).toBe(true)
    expect(validPhone('+44 20 7946 0958')).toBe(true)
    expect(validPhone('12')).toBe(false)
  })
})

describe('schemas', () => {
  it('require a value (empty text, null and empty lists are missing)', () => {
    for (const empty of [null, undefined, '', '  ', []]) expect(firstError(requiredSchema(), empty)).toBe('Συμπληρώστε το πεδίο.')
    expect(firstError(requiredSchema(), 'x')).toBe('')
    expect(firstError(requiredSchema(), 0)).toBe('')
    expect(firstError(requiredSchema(), false)).toBe('')
  })

  it('leave empty values to "required"', () => {
    for (const rule of ['email', 'phone', 'url', 'greekVat', 'iban'] as const) {
      expect(firstError(formatSchema(rule), '')).toBe('')
    }
    expect(firstError(boundsSchema(1, 2), '')).toBe('')
  })

  it('check e-mail, phone, URL, VAT and IBAN formats', () => {
    expect(firstError(formatSchema('email'), 'teacher@malisiova.test')).toBe('')
    expect(firstError(formatSchema('email'), 'teacher@')).toBe('Εισαγάγετε έγκυρη διεύθυνση e-mail.')
    expect(firstError(formatSchema('phone'), '210-123-4567')).toBe('')
    expect(firstError(formatSchema('phone'), '12')).not.toBe('')
    expect(firstError(formatSchema('url'), 'https://malisiova.gr')).toBe('')
    expect(firstError(formatSchema('url'), 'malisiova.gr')).toBe('')
    expect(firstError(formatSchema('url'), 'not a url')).not.toBe('')
    expect(firstError(formatSchema('greekVat'), '123456783')).toBe('')
    expect(firstError(formatSchema('greekVat'), '123456789')).toBe('Ο ΑΦΜ δεν είναι έγκυρος.')
    expect(firstError(formatSchema('iban'), 'GR1601101250000000012300695')).toBe('')
    expect(firstError(formatSchema('iban'), 'GR00')).toBe('Το IBAN δεν είναι έγκυρο.')
  })

  it('check bounds and name the bound in the message', () => {
    expect(firstError(boundsSchema(5), 5)).toBe('')
    expect(firstError(boundsSchema(5), 4)).toContain('μικρότερη από 5')
    expect(firstError(boundsSchema(undefined, 20), 21)).toContain('μεγαλύτερη από 20')
    expect(firstError(boundsSchema(undefined, 20), 20)).toBe('')
    expect(firstError(boundsSchema(), 1)).toBe('')
  })

  it('answer in the current language', async () => {
    await i18n.changeLanguage('en')
    expect(firstError(requiredSchema(), '')).toBe('Please fill in this field.')
    expect(firstError(formatSchema('greekVat'), '123456789')).toBe('The VAT number is not valid.')
    expect(firstError(boundsSchema(undefined, 20), 30)).toBe('The value cannot be more than 20.')
  })
})
