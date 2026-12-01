import { z } from 'zod'
import { isValidPhoneNumber } from 'libphonenumber-js'
import { electronicFormatIBAN, isValidIBAN } from 'ibantools'
import i18n, { tKey } from './i18n'

/**
 * Format checks for form fields, as Zod schemas. Each one accepts an empty value (that is what `required` is for)
 * and answers with a message in the current language.
 */
export type FormatRule = 'email' | 'phone' | 'url' | 'iban' | 'greekVat'

/** Greek VAT number (ΑΦΜ): nine digits, the last a check digit over the other eight. */
export function validGreekVat(value: string) {
  if (!/^\d{9}$/.test(value)) return false
  const multipliers = [256, 128, 64, 32, 16, 8, 4, 2]
  const remainder = multipliers.reduce((sum, multiplier, i) => sum + Number(value.charAt(i)) * multiplier, 0) % 11
  return (remainder > 9 ? 0 : remainder) === Number(value.charAt(8))
}

/** An IBAN of any country, with or without spaces, in any case. */
export const validIban = (value: string) => isValidIBAN(electronicFormatIBAN(value) ?? '')

/** A phone number; numbers without a country code are read as Greek ones. */
export const validPhone = (value: string) => isValidPhoneNumber(value, 'GR')

const validUrl = (value: string) =>
  z.url({ protocol: /^https?$/, hostname: z.regexes.domain }).safeParse(/^https?:\/\//i.test(value) ? value : `https://${value}`).success

export const isEmpty = (value: unknown) =>
  value == null || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && value.length === 0)

const formatCheck = (valid: (text: string) => boolean, message: string) =>
  z.unknown().refine(value => isEmpty(value) || valid(String(value).trim()), { error: () => i18n.t(message) })

/** The schema of each format rule (built on use, so its message follows the current language). */
export function formatSchema(rule: FormatRule): z.ZodType {
  switch (rule) {
    case 'email':
      return formatCheck(text => z.email().safeParse(text).success, tKey('Please enter a valid e-mail'))
    case 'phone':
      return formatCheck(validPhone, tKey('Please enter a valid phone number'))
    case 'url':
      return formatCheck(validUrl, tKey('Please enter a valid URL'))
    case 'iban':
      return formatCheck(validIban, tKey('Invalid IBAN'))
    case 'greekVat':
      return formatCheck(validGreekVat, tKey('Invalid VAT number'))
  }
}

/** A value is present (empty text, null and empty lists are missing). */
export const requiredSchema = () =>
  z.unknown().refine(value => !isEmpty(value), { error: () => i18n.t('Please fill in this field') })

/** A number within bounds (an empty value is left to `required`). */
export const boundsSchema = (min?: number, max?: number) =>
  z.unknown()
    .refine(value => isEmpty(value) || min == null || Number(value) >= min, { error: () => i18n.t('Value below minimum', { min }) })
    .refine(value => isEmpty(value) || max == null || Number(value) <= max, { error: () => i18n.t('Value above maximum', { max }) })

/** The first message of a schema for this value, or '' when it is valid. */
export function firstError(schema: z.ZodType, value: unknown): string {
  const result = schema.safeParse(value)
  return result.success ? '' : result.error.issues[0]?.message ?? ''
}
