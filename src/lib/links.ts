import type { FileRouteTypes, FileRoutesByTo } from '@/routeTree.gen'

/**
 * Typed link targets built from the generated route tree. Router's own ToOptions is generic over `from`/`to`
 * and, used as a stored value, does not require path params nor check search; this union does both, so a
 * wrong path, a missing param or an unknown search key is a compile error wherever a target is written.
 */

/** Every registered route path (as written in `to`). */
export type RoutePath = FileRouteTypes['to']

type ParamsOf<P extends RoutePath> = FileRoutesByTo[P]['types']['allParams']
type SearchOf<P extends RoutePath> = FileRoutesByTo[P]['types']['fullSearchSchemaInput']

// A key is optional exactly when every property of its value is optional.
type Slot<K extends string, T> = object extends T ? { [Q in K]?: T } : { [Q in K]: T }

/** Where a link goes: a route path plus its (checked) params and search. */
export type LinkTarget = {
  [P in RoutePath]: { to: P } & Slot<'params', ParamsOf<P>> & Slot<'search', SearchOf<P>>
}[RoutePath]

/** Route paths that need no params (navigation items, back links). */
export type StaticRoutePath = { [P in RoutePath]: object extends ParamsOf<P> ? P : never }[RoutePath]
