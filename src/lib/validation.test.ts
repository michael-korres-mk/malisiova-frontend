import { describe, expect, it } from 'vitest'
import i18n from './i18n'
import { checkRule, validGreekVat, validIban } from './validation'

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

describe('IBAN', () => {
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

describe('checkRule', () => {
  it('requires a value (empty text, null and empty lists are missing)', () => {
    for (const empty of [null, undefined, '', []]) expect(checkRule('required', empty)).toBe('Πρέπει να συμπληρώσετε το πεδίο.')
    expect(checkRule('required', 'x')).toBe('')
    expect(checkRule('required', 0)).toBe('')
    expect(checkRule('required', false)).toBe('')
  })

  it('leaves empty values to "required"', () => {
    for (const rule of ['email', 'phone', 'url', 'grvat', 'iban', 'minvalue', 'maxvalue'] as const) {
      expect(checkRule(rule, '', { minvalue: 1, maxvalue: 2 })).toBe('')
    }
  })

  it('checks e-mail, phone, URL, VAT and IBAN formats', () => {
    expect(checkRule('email', 'teacher@malisiova.test')).toBe('')
    expect(checkRule('email', 'teacher@')).toBe('Παρακαλώ εισάγετε ένα έγκυρο e-mail.')
    expect(checkRule('phone', '210-123-4567')).toBe('')
    expect(checkRule('phone', '12')).not.toBe('')
    expect(checkRule('url', 'https://malisiova.gr')).toBe('')
    expect(checkRule('url', 'not a url')).not.toBe('')
    expect(checkRule('grvat', '123456783')).toBe('')
    expect(checkRule('grvat', '123456789')).toBe('Το ΑΦΜ δεν είναι έγκυρο')
    expect(checkRule('iban', 'GR1601101250000000012300695')).toBe('')
    expect(checkRule('iban', 'GR00')).toBe('Το IBAN δεν είναι έγκυρο')
  })

  it('checks bounds and names the bound in the message', () => {
    expect(checkRule('minvalue', 5, { minvalue: 5 })).toBe('')
    expect(checkRule('minvalue', 4, { minvalue: 5 })).toContain('(5)')
    expect(checkRule('maxvalue', 21, { maxvalue: 20 })).toContain('(20)')
    expect(checkRule('maxvalue', 20, { maxvalue: 20 })).toBe('')
    expect(checkRule('minvalue', 1)).toBe('')
  })

  it('answers in the current language', async () => {
    await i18n.changeLanguage('en')
    expect(checkRule('required', '')).toBe('Please fill in this field.')
    expect(checkRule('grvat', '123456789')).toBe('VAT is invalid')
    expect(checkRule('maxvalue', 30, { maxvalue: 20 })).toBe('The value is above the maximum allowed (20).')
  })
})
