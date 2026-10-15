import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FormField from './FormField'
import type { Entity, FieldConfig } from './types'

const grid: FieldConfig = {
  id: 'entries', type: 'grid', label: 'Παρουσίες', rowKey: 'studentId', rowLabel: 'name', noDataText: 'Κανένας μαθητής',
  columns: [
    { id: 'name', type: 'text', label: 'Μαθητής', readonly: true },
    { id: 'status', type: 'choice', label: 'Κατάσταση', options: [{ id: 'PRESENT', title: 'Παρών' }, { id: 'ABSENT', title: 'Απών' }] },
    { id: 'justified', type: 'checkbox', label: 'Δικαιολογημένη', optionLabel: 'Δικαιολογημένη', disabledWhen: row => row.status !== 'ABSENT' },
    { id: 'grade', type: 'text', label: 'Βαθμός', placeholder: 'Χωρίς βαθμό', pattern: /^\d{1,2}$/ },
  ],
}

const rows = [
  { studentId: 1, name: 'Αλεξίου Άννα', status: null, justified: false, grade: '' },
  { studentId: 2, name: 'Βασιλείου Βασίλης', status: 'ABSENT', justified: false, grade: '' },
]

function Harness({ field = grid, initial = rows, onChange = () => undefined }: {
  field?: FieldConfig
  initial?: Entity[]
  onChange?: (rows: Entity[]) => void
}) {
  const [entity, setEntity] = useState<Entity>({ entries: initial })
  return (
    <FormField field={field} entity={entity} onChange={(id, value) => {
      setEntity(current => ({ ...current, [id]: value }))
      onChange(value as Entity[])
    }} />
  )
}

const rowOf = (name: string) => screen.getByText(name).closest('li')!

describe('grid field', () => {
  it('lays out one row per record under the column headings', () => {
    const { container } = render(<Harness />)
    expect(container.querySelectorAll('li.mv-roster__row')).toHaveLength(2)
    const head = container.querySelector('.mv-roster__head')!
    expect(head).toHaveTextContent('Μαθητής')
    expect(head).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByRole('list', { name: 'Παρουσίες' })).toBeInTheDocument()
  })

  it('changes only the edited row', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await userEvent.click(within(rowOf('Αλεξίου Άννα')).getByRole('button', { name: 'Παρών' }))
    expect(onChange).toHaveBeenLastCalledWith([{ ...rows[0], status: 'PRESENT' }, rows[1]])
  })

  it('names each input after its column and row', () => {
    render(<Harness />)
    expect(screen.getByRole('textbox', { name: 'Βαθμός Αλεξίου Άννα' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Κατάσταση Βασιλείου Βασίλης' })).toBeInTheDocument()
  })

  it('applies per-row rules: "justified" only for absences', async () => {
    render(<Harness />)
    const first = within(rowOf('Αλεξίου Άννα')).getByRole('checkbox', { name: 'Δικαιολογημένη' })
    expect(first).toBeDisabled()
    expect(within(rowOf('Βασιλείου Βασίλης')).getByRole('checkbox', { name: 'Δικαιολογημένη' })).toBeEnabled()
    await userEvent.click(within(rowOf('Αλεξίου Άννα')).getByRole('button', { name: 'Απών' }))
    expect(first).toBeEnabled()
  })

  it('flags an invalid cell as soon as it is typed', async () => {
    render(<Harness />)
    const grade = screen.getByRole('textbox', { name: 'Βαθμός Αλεξίου Άννα' })
    await userEvent.type(grade, '123')
    expect(grade).toHaveAttribute('aria-invalid', 'true')
    await userEvent.clear(grade)
    await userEvent.type(grade, '12')
    expect(grade).toHaveAttribute('aria-invalid', 'false')
  })

  it('reads as text when locked', () => {
    render(<Harness field={{ ...grid, disabled: true }} initial={[{ ...rows[0], grade: '17,5' }]} />)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByText('17,5')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Παρών' })).toBeDisabled()
  })

  it('says when there are no rows', () => {
    render(<Harness initial={[]} />)
    expect(screen.getByText('Κανένας μαθητής')).toBeInTheDocument()
  })
})
