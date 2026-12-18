import { createRouter } from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'
import { routeTree } from './routeTree.gen'
import { queryClient } from './lib/queryClient'

export interface RouterContext {
  queryClient: QueryClient
}

/**
 * Created after Keycloak has finished signing in (see main.tsx): by then keycloak-js has removed its
 * callback fragment (#state=…&code=…) from the address bar, so the router never sees or restores it.
 */
export function createAppRouter() {
  return createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    scrollRestoration: true,
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
  interface StaticDataRouteOption {
    /** Translation key of the page title shown in the breadcrumbs. */
    breadcrumb?: string
    /** A dashboard: the breadcrumbs show only "Home". */
    home?: boolean
    /** The rights that open the page, any one of them (src/lib/rights.ts); none: everyone in its area. */
    rights?: readonly string[]
  }
}
