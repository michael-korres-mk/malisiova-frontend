import i18n from './i18n'

/**
 * Field validation rules for the metadata-driven forms. Each rule returns an error message in the current
 * language, or '' when valid.
 */
export type RuleName = 'required' | 'email' | 'phone' | 'url' | 'grvat' | 'iban' | 'minvalue' | 'maxvalue'

const isEmpty = (value: unknown) =>
  value == null || value === '' || (Array.isArray(value) && value.length === 0)

const EMAIL = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/
const PHONE = /^([+0-9.]{3,5})?\(?([0-9]{3})\)?[-. ]?([0-9]{3})[-. ]?([0-9]{4})$/
const URL_PATTERN = /^(https?:\/\/)?(www\.)?[a-zA-Z0-9.-]+\.[a-zA-Z]{2,5}\.?/

/** Greek VAT number (ΑΦΜ) check digit. */
export function validGreekVat(value: string) {
  if (!/^\d{9}$/.test(value)) return false
  const multipliers = [256, 128, 64, 32, 16, 8, 4, 2]
  let total = multipliers.reduce((sum, multiplier, i) => sum + Number(value.charAt(i)) * multiplier, 0) % 11
  total = total > 9 ? 0 : total
  return total === Number(value.charAt(8))
}

const IBAN_LENGTHS: Record<string, number> = {
  AD: 24, AE: 23, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24, FI: 18, FR: 27,
  GB: 22, GR: 27, HR: 21, HU: 28, IE: 22, IT: 27, LT: 20, LU: 20, LV: 21, MT: 31, NL: 18, NO: 15, PL: 28, PT: 25,
  RO: 24, SE: 24, SI: 19, SK: 24,
}

export function validIban(value: string) {
  const iban = value.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const code = iban.match(/^([A-Z]{2})(\d{2})([A-Z\d]+)$/)
  if (!code || iban.length !== IBAN_LENGTHS[code[1]]) return false
  const digits = (code[3] + code[1] + code[2]).replace(/[A-Z]/g, letter => String(letter.charCodeAt(0) - 55))
  let checksum: number | string = digits.slice(0, 2)
  for (let offset = 2; offset < digits.length; offset += 7) {
    checksum = parseInt(String(checksum) + digits.substring(offset, offset + 7), 10) % 97
  }
  return checksum === 1
}

export interface RuleContext {
  minvalue?: number
  maxvalue?: number
}

export function checkRule(rule: RuleName, value: unknown, context: RuleContext = {}): string {
  const t = (key: string, options?: Record<string, unknown>) => i18n.t(key, options)
  if (rule === 'required') {
    return isEmpty(value) ? t('Please fill in this field') : ''
  }
  if (isEmpty(value)) return ''
  const text = String(value)
  switch (rule) {
    case 'email':
      return EMAIL.test(text) ? '' : t('Please enter a valid e-mail')
    case 'phone':
      return PHONE.test(text) ? '' : t('Please enter a valid phone number')
    case 'url':
      return URL_PATTERN.test(text) ? '' : t('Please enter a valid URL')
    case 'grvat':
      return validGreekVat(text) ? '' : t('VAT Invalid')
    case 'iban':
      return validIban(text) ? '' : t('IBAN Invalid')
    case 'minvalue':
      return context.minvalue == null || Number(value) >= context.minvalue
        ? '' : t('Value below minimum', { min: context.minvalue })
    case 'maxvalue':
      return context.maxvalue == null || Number(value) <= context.maxvalue
        ? '' : t('Value above maximum', { max: context.maxvalue })
  }
}