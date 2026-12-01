import { useEffect, type ReactNode } from 'react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { recordSchema } from '@/components/records/fields'
import type { FieldConfig, RecordData } from '@/components/records/types'

/**
 * A React Hook Form validated like a record form (Zod schema of `fields`), for testing inputs that live inside one.
 * `render` gets the current values; `onValues` hears every change.
 */
export function FormHarness({ fields, defaultValues, onValues, render }: {
  fields: FieldConfig[]
  defaultValues: RecordData
  onValues?: (values: RecordData) => void
  render: (values: RecordData) => ReactNode
}) {
  const form = useForm<RecordData>({
    defaultValues,
    mode: 'all',
    resolver: (values, context, options) => zodResolver(recordSchema(fields, values), undefined, { raw: true })(values, context, options),
  })
  const values = useWatch({ control: form.control }) as RecordData
  useEffect(() => onValues?.(values), [values, onValues])
  return <FormProvider {...form}>{render(values)}</FormProvider>
}
