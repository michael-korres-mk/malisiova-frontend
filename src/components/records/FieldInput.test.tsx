import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FieldInput from './FieldInput'
import type { FieldConfig, RecordData } from './types'

/** FieldInput with its own record, reporting every change. */
function Harness({ field, initial = {}, onChange = () => undefined, error, compact, ariaLabel }: {
  field: FieldConfig
  initial?: RecordData
  onChange?: (id: string, value: unknown) => void
  error?: string
  compact?: boolean
  ariaLabel?: string
}) {
  const [record, setRecord] = useState<RecordData>(initial)
  return (
    <FieldInput field={field} value={record[field.id]} record={record} error={error} compact={compact} ariaLabel={ariaLabel}
      onChange={value => {
        setRecord(current => ({ ...current, [field.id]: value }))
        onChange(field.id, value)
      }} />
  )
}

const lessons = [{ id: 1, title: 'Μαθηματικά' }, { id: 2, title: 'Φυσική' }]

describe('text fields', () => {
  it('edit text, with label, limit and character counter', async () => {
    const onChange = vi.fn()
    render(<Harness field={{ id: 'content', type: 'textarea', label: 'Αξιολόγηση', maxLength: 10, counter: true }} onChange={onChange} />)
    const input = screen.getByLabelText('Αξιολόγηση')
    expect(input).toHaveAttribute('maxlength', '10')
    await userEvent.type(input, 'Καλά')
    expect(onChange).toHaveBeenLastCalledWith('content', 'Καλά')
    expect(screen.getByText('4 / 10')).toBeInTheDocument()
  })

  it('turn numbers into numbers', async () => {
    const onChange = vi.fn()
    render(<Harness field={{ id: 'hours', type: 'number', label: 'Ώρες' }} onChange={onChange} />)
    await userEvent.type(screen.getByLabelText('Ώρες'), '7')
    expect(onChange).toHaveBeenLastCalledWith('hours', 7)
  })

  it('show the error instead of the hint and mark the input invalid', () => {
    render(<Harness field={{ id: 'afm', type: 'text', label: 'ΑΦΜ', hint: '9 ψηφία' }} error="Ο ΑΦΜ δεν είναι έγκυρος." />)
    expect(screen.getByLabelText('ΑΦΜ')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Ο ΑΦΜ δεν είναι έγκυρος.')).toBeInTheDocument()
    expect(screen.queryByText('9 ψηφία')).not.toBeInTheDocument()
  })

  it('in a grid row: small, named by aria-label; read-only values read as text', () => {
    const { unmount } = render(<Harness compact ariaLabel="Βαθμός Παπά Μαρία" field={{ id: 'grade', type: 'text', label: 'Βαθμός' }} />)
    expect(screen.getByRole('textbox', { name: 'Βαθμός Παπά Μαρία' })).toBeInTheDocument()
    unmount()
    render(<Harness compact field={{ id: 'name', type: 'text', readonly: true }} initial={{ name: 'Παπά Μαρία' }} />)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByText('Παπά Μαρία')).toBeInTheDocument()
  })

  it('cut dates to the input format and clear to null', async () => {
    const onChange = vi.fn()
    render(<Harness field={{ id: 'date', type: 'date', label: 'Ημερομηνία', max: '2026-10-15' }} initial={{ date: '2026-10-05T10:00:00' }} onChange={onChange} />)
    const input = screen.getByLabelText('Ημερομηνία')
    expect(input).toHaveValue('2026-10-05')
    expect(input).toHaveAttribute('max', '2026-10-15')
    await userEvent.clear(input)
    expect(onChange).toHaveBeenLastCalledWith('date', null)
  })

  it('render nothing for hidden fields', () => {
    const { container } = render(<Harness field={{ id: 'secret', type: 'hidden' }} initial={{ secret: 1 }} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('select', () => {
  it('stores the option id, or the option itself with `object`', async () => {
    const onChange = vi.fn()
    const { unmount } = render(<Harness field={{ id: 'lesson', type: 'select', label: 'Μάθημα', options: lessons }} onChange={onChange} />)
    await userEvent.click(screen.getByRole('combobox', { name: 'Μάθημα' }))
    await userEvent.click(screen.getByRole('option', { name: 'Φυσική' }))
    expect(onChange).toHaveBeenLastCalledWith('lesson', 2)
    expect(screen.getByRole('combobox', { name: 'Μάθημα' })).toHaveTextContent('Φυσική')
    unmount()

    render(<Harness field={{ id: 'lesson', type: 'select', object: true, label: 'Μάθημα', options: lessons }} onChange={onChange} />)
    await userEvent.click(screen.getByRole('combobox', { name: 'Μάθημα' }))
    await userEvent.click(screen.getByRole('option', { name: 'Μαθηματικά' }))
    expect(onChange).toHaveBeenLastCalledWith('lesson', { id: 1, title: 'Μαθηματικά' })
  })

  it('can be cleared when it is not required', async () => {
    const onChange = vi.fn()
    render(<Harness field={{ id: 'lesson', type: 'select', label: 'Μάθημα', options: lessons }} initial={{ lesson: 1 }} onChange={onChange} />)
    await userEvent.click(screen.getByRole('combobox', { name: 'Μάθημα' }))
    await userEvent.click(screen.getByRole('option', { name: '—' }))
    expect(onChange).toHaveBeenLastCalledWith('lesson', null)
  })

  it('keeps a list with `multiple`', async () => {
    const onChange = vi.fn()
    render(<Harness field={{ id: 'lessons', type: 'select', multiple: true, label: 'Μαθήματα', options: lessons }} onChange={onChange} />)
    await userEvent.click(screen.getByRole('combobox', { name: 'Μαθήματα' }))
    await userEvent.click(screen.getByRole('option', { name: 'Μαθηματικά' }))
    await userEvent.click(screen.getByRole('option', { name: 'Φυσική' }))
    expect(onChange).toHaveBeenLastCalledWith('lessons', [1, 2])
  })

  it('picks the only option by itself with `autoSelect`', () => {
    const onChange = vi.fn()
    render(<Harness field={{ id: 'department', type: 'select', label: 'Τμήμα', autoSelect: true, options: [{ id: 5, title: 'Α1' }] }} onChange={onChange} />)
    expect(onChange).toHaveBeenCalledWith('department', 5)
    expect(screen.getByRole('combobox', { name: 'Τμήμα' })).toHaveTextContent('Α1')
  })

  it('says so when there is nothing to choose', async () => {
    render(<Harness field={{ id: 'department', type: 'select', label: 'Τμήμα', options: [], emptyText: 'Δεν υπάρχουν τμήματα' }} />)
    await userEvent.click(screen.getByRole('combobox', { name: 'Τμήμα' }))
    expect(screen.getByRole('option', { name: 'Δεν υπάρχουν τμήματα' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('shows the saved title of a value whose option is not loaded', () => {
    render(<Harness field={{ id: 'lesson', type: 'select', object: true, label: 'Μάθημα', options: [] }} initial={{ lesson: { id: 9, title: 'Αγγλικά' } }} />)
    expect(screen.getByRole('combobox', { name: 'Μάθημα' })).toHaveTextContent('Αγγλικά')
  })
})

describe('choices', () => {
  it('radio buttons give back the option id with its type', async () => {
    const onChange = vi.fn()
    render(<Harness field={{ id: 'student', type: 'radio', label: 'Μαθητής', options: [{ id: 7, title: 'Μαρία' }, { id: 8, title: 'Νίκος' }] }} onChange={onChange} />)
    await userEvent.click(screen.getByRole('radio', { name: 'Νίκος' }))
    expect(onChange).toHaveBeenLastCalledWith('student', 8)
    expect(screen.getByRole('radio', { name: 'Νίκος' })).toBeChecked()
  })

  it('a choice toggles: choosing the active option again clears it; the chosen one gets its class', async () => {
    const onChange = vi.fn()
    const options = [{ id: 'PRESENT', title: 'Παρών', selectedClassName: 'is-present' }, { id: 'ABSENT', title: 'Απών' }]
    render(<Harness compact ariaLabel="Κατάσταση Μαρία" field={{ id: 'status', type: 'choice', options }} onChange={onChange} />)
    expect(screen.getByRole('group', { name: 'Κατάσταση Μαρία' })).toBeInTheDocument()
    const present = screen.getByRole('button', { name: 'Παρών' })
    await userEvent.click(present)
    expect(onChange).toHaveBeenLastCalledWith('status', 'PRESENT')
    expect(present).toHaveAttribute('aria-pressed', 'true')
    expect(present).toHaveClass('is-present')
    await userEvent.click(present)
    expect(onChange).toHaveBeenLastCalledWith('status', null)
  })

  it('checkboxes and switches hold booleans; a record can lock them', async () => {
    const onChange = vi.fn()
    const { unmount } = render(<Harness field={{ id: 'shared', type: 'switch', optionLabel: 'Ορατή στους γονείς' }} onChange={onChange} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Ορατή στους γονείς' }))
    expect(onChange).toHaveBeenLastCalledWith('shared', true)
    unmount()

    render(<Harness field={{ id: 'justified', type: 'checkbox', optionLabel: 'Δικαιολογημένη', disabledWhen: row => row.status === 'PRESENT' }}
      initial={{ status: 'PRESENT' }} />)
    expect(screen.getByRole('checkbox', { name: 'Δικαιολογημένη' })).toBeDisabled()
  })
})

describe('rich text', () => {
  it('reads as sanitised HTML when locked', () => {
    const { container } = render(<Harness field={{ id: 'body', type: 'richtext', label: 'Λεπτομέρειες', disabled: true }}
      initial={{ body: '<p>Καλημέρα</p><img src="x" onerror="alert(1)">' }} />)
    expect(screen.getByText('Λεπτομέρειες')).toBeInTheDocument()
    expect(screen.getByText('Καλημέρα')).toBeInTheDocument()
    expect(container.querySelector('img')).not.toHaveAttribute('onerror')
  })

  it('offers the formatting toolbar while editing', () => {
    render(<Harness field={{ id: 'body', type: 'richtext', label: 'Λεπτομέρειες', required: true }} />)
    const toolbar = screen.getByRole('toolbar', { name: 'Λεπτομέρειες *' })
    expect(within(toolbar).getByRole('button', { name: 'Έντονα' })).toBeInTheDocument()
  })
})
