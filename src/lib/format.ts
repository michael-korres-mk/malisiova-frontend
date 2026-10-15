import dayjs from 'dayjs'
import 'dayjs/locale/el'
import i18n from './i18n'

// Day and month names follow the UI language.
const dayjsLocale = (language: string) => dayjs.locale(language === 'en' ? 'en' : 'el')
dayjsLocale(i18n.language)
i18n.on('languageChanged', dayjsLocale)

const valid = (value: unknown) => value != null && value !== '' && dayjs(value as string).isValid()

export const formatDate = (value: unknown) => (valid(value) ? dayjs(value as string).format('DD/MM/YYYY') : '')
export const formatDateTime = (value: unknown) => (valid(value) ? dayjs(value as string).format('DD/MM/YYYY HH:mm') : '')
export const formatLongDate = (value: unknown) => (valid(value) ? dayjs(value as string).format('dddd DD/MM/YYYY') : '')

/** yyyy-mm-dd in local time (input[type=date] format). */
export const isoDate = (date = new Date()) => dayjs(date).format('YYYY-MM-DD')
/** yyyy-mm-ddTHH:mm in local time (input[type=datetime-local] format). */
export const isoDateTimeLocal = (value: unknown = new Date()) => (valid(value) ? dayjs(value as string).format('YYYY-MM-DDTHH:mm') : '')
/** Local date-time as the API expects it (no zone). */
export const apiDateTime = (value: unknown) => (valid(value) ? dayjs(value as string).format('YYYY-MM-DDTHH:mm:ss') : null)

/** Greek grade notation: decimal comma, dash when there is no grade. */
export const formatGrade = (value: unknown) => (value == null || value === '' ? '–' : String(value).replace('.', ','))

/** Current school year as "2026-2027": a new year starts in September. */
export function schoolYear(today = new Date()) {
  const year = today.getFullYear()
  return today.getMonth() <= 7 ? `${year - 1}-${year}` : `${year}-${year + 1}`
}

export const translate = (value: unknown) => (value == null || value === '' ? '' : i18n.t(String(value)))
