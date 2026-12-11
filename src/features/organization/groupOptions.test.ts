import { describe, expect, it } from 'vitest'
import { group, roster } from '@/test/fixtures'
import { gradeLevelsOf, groupLabel, groupOptions, groupsOfGradeLevels, lessonOptionsOf, rosterOptions, schoolYearOptions } from './groupOptions'

const levelA = { id: 2, title: 'Α Γυμνασίου', enabled: true }
const levelB = { id: 3, title: 'Β Γυμνασίου', enabled: true }
const groups = [
  group(6, 'Β1', [[4, 'Φυσική']], { gradeLevel: levelB }),
  group(5, 'Α1', [[3, 'Μαθηματικά']], { gradeLevel: levelA }),
  group(7, 'Άλγεβρα', [], { gradeLevel: levelA, kind: 'SMALL_GROUP' }),
]

describe('group options', () => {
  it('names a class by its title and any other group with its kind', () => {
    expect(groupLabel(groups[1])).toBe('Α1')
    expect(groupLabel(groups[2])).toBe('Άλγεβρα (Ομαδικό)')
  })

  it('lists each group once, alphabetically, with its grade level', () => {
    expect(groupOptions(groups)).toEqual([
      { id: 5, title: 'Α1', gradeLevelId: 2 },
      { id: 7, title: 'Άλγεβρα (Ομαδικό)', gradeLevelId: 2 },
      { id: 6, title: 'Β1', gradeLevelId: 3 },
    ])
  })

  it('takes a group\'s lessons from the list, whatever form its id has', () => {
    expect(lessonOptionsOf(groups, '5')).toEqual([{ id: 3, title: 'Μαθηματικά' }])
    expect(lessonOptionsOf(groups, 99)).toEqual([])
  })

  it('derives the grade levels from the groups and filters groups by them', () => {
    expect(gradeLevelsOf(groups)).toEqual([{ id: 2, title: 'Α Γυμνασίου' }, { id: 3, title: 'Β Γυμνασίου' }])
    expect(groupsOfGradeLevels(groups, ['3']).map(option => option.id)).toEqual([6])
  })

  it('lists a roster alphabetically', () => {
    expect(rosterOptions(roster(5, [2, 'Βασιλείου Βασίλης'], [1, 'Αλεξίου Άννα'])).map(option => option.title))
      .toEqual(['Αλεξίου Άννα', 'Βασιλείου Βασίλης'])
  })

  it('lists school years newest first and marks the current one', () => {
    const years = [
      { id: 1, title: '2025-2026', startDate: '2025-09-01', endDate: '2026-08-31', current: false, enabled: true },
      { id: 2, title: '2026-2027', startDate: '2026-09-01', endDate: '2027-08-31', current: true, enabled: true },
    ]
    expect(schoolYearOptions(years)).toEqual([{ id: 2, title: '2026-2027 (τρέχουσα)' }, { id: 1, title: '2025-2026' }])
  })
})
