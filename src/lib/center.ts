/**
 * The center a staff member acts in (phase R, slice R3; approval item 45). Every API call sends it as `center-id`;
 * the API checks that the person may act there. Kept per device, so a refresh stays in the same center.
 */
const KEY = 'malisiova.centerId'

export function storedCenter(): number | null {
  const value = Number(localStorage.getItem(KEY))
  return Number.isInteger(value) && value > 0 ? value : null
}

export function storeCenter(id: number | null | undefined) {
  if (id) localStorage.setItem(KEY, String(id))
  else localStorage.removeItem(KEY)
}

export const CENTER_HEADER = 'center-id'
