import { useSyncExternalStore } from 'react'

/**
 * Minimal external store: readable outside React (router guards, the API client) and subscribable inside it.
 */
export function createStore<T>(initial: T) {
  let state = initial
  const listeners = new Set<() => void>()
  return {
    get: () => state,
    set(update: Partial<T> | ((current: T) => T)) {
      state = typeof update === 'function' ? update(state) : { ...state, ...update }
      listeners.forEach(listener => listener())
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export function useStore<T>(store: ReturnType<typeof createStore<T>>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}
