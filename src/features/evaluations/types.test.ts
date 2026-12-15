import { describe, expect, it } from 'vitest'
import { evaluationPayload, evaluationToForm } from './types'

describe('evaluationPayload', () => {
  it('sends only what staff write, and the group the evaluation is written in', () => {
    const loaded = {
      id: 4, studentId: 7, departmentId: 5, department: 'Α1', periodLabel: ' Α΄ τρίμηνο ', lessonId: undefined, lesson: 'Μαθηματικά',
      content: 'Καλή πρόοδος', sharedWithGuardians: undefined, author: 'Καθηγητής', evaluationDate: '2026-10-01',
    }
    expect(evaluationPayload(evaluationToForm(loaded))).toEqual({
      id: 4, studentId: 7, groupId: 5, periodLabel: 'Α΄ τρίμηνο', lessonId: null, content: 'Καλή πρόοδος', sharedWithGuardians: false,
    })
  })

  it('sends the group of a new evaluation as chosen on the list', () => {
    expect(evaluationPayload({ studentId: 7, groupId: 6, periodLabel: 'Α΄', content: 'x' }).groupId).toBe(6)
  })
})
