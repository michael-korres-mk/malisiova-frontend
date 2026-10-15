import { beforeEach, describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { forgetAll, remember, rememberedValue, useRememberedState } from './listMemory'

describe('list memory', () => {
  beforeEach(forgetAll)

  it('keeps values per key for the visit', () => {
    remember('grades', { department: 3 })
    expect(rememberedValue('grades')).toEqual({ department: 3 })
    expect(rememberedValue('attendance')).toBeUndefined()
  })

  it('starts a state from the remembered value and remembers changes', () => {
    const first = renderHook(() => useRememberedState('evaluations', { department: null as number | null }))
    expect(first.result.current[0]).toEqual({ department: null })
    act(() => first.result.current[1]({ department: 5 }))
    first.unmount()

    // Coming back to the screen: the class chosen before is still there.
    const again = renderHook(() => useRememberedState('evaluations', { department: null as number | null }))
    expect(again.result.current[0]).toEqual({ department: 5 })
  })
})
