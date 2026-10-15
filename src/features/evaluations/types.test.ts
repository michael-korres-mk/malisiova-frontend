import { describe, expect, it } from 'vitest'
import { evaluationPayload } from './types'

describe('evaluationPayload', () => {
  it('sends only what staff write', () => {
    const loaded = {
      id: 4, studentId: 7, departmentId: 5, periodLabel: ' Α΄ τρίμηνο ', lessonId: undefined, lesson: 'Μαθηματικά',
      content: 'Καλή πρόοδος', sharedWithGuardians: undefined, author: 'Καθηγητής', evaluationDate: '2026-10-01',
    }
    expect(evaluationPayload(loaded)).toEqual({
      id: 4, studentId: 7, periodLabel: 'Α΄ τρίμηνο', lessonId: null, content: 'Καλή πρόοδος', sharedWithGuardians: false,
    })
  })
})
