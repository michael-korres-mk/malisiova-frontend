import { useState } from 'react'

/**
 * What a list was filtered by, kept for the rest of the visit: leaving a list for one of its records and
 * coming back (or saving) shows the same class / student again instead of an empty list.
 */
const memory = new Map<string, unknown>()

export const rememberedValue = <T>(key: string): T | undefined => memory.get(key) as T | undefined
export const remember = (key: string, value: unknown) => memory.set(key, value)
export const forgetAll = () => memory.clear()

/** useState that starts from (and keeps) the remembered value of `key`. */
export function useRememberedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => rememberedValue<T>(key) ?? initial)
  const set = (next: T) => {
    remember(key, next)
    setValue(next)
  }
  return [value, set] as const
}
