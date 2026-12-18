import { hasAuthority } from './session'

/** Thrown by a guard when the user lacks the right a page needs; the layout shows "not allowed" in its place. */
export class NotAllowedError extends Error {
  constructor() {
    super('not allowed')
    this.name = 'NotAllowedError'
  }
}

/** True when the user holds one of the rights (none listed: open to everyone who reached the page's area). */
export const holdsAny = (rights: readonly string[] | undefined, has: (authority: string) => boolean = hasAuthority) =>
  !rights || rights.some(right => has(right))

/**
 * Route guard (SEC-NAV-001): every matched route's `staticData.rights` must be satisfied, so typing an address does
 * not get around the menu. The API still decides; this only keeps people off pages that would refuse them.
 */
export function requireRouteRights(
  matches: readonly { staticData?: { rights?: readonly string[] } }[],
  has: (authority: string) => boolean = hasAuthority,
) {
  if (!matches.every(match => holdsAny(match.staticData?.rights, has))) throw new NotAllowedError()
}
