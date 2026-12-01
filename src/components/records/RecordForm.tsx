import { useLayoutEffect, useState, type ReactNode } from 'react'
import { FormProvider } from 'react-hook-form'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import { apiErrorMessage } from '@/lib/api'
import { successToast } from '@/lib/toast'
import BackLink from '@/components/common/BackLink'
import ErrorSummary from '@/components/common/ErrorSummary'
import FieldGroup from './FieldGroup'
import { recordSchema } from './fields'
import { RecordChangeContext, type FormMode, type RecordEditor } from './useRecordForm'
import type { GroupConfig, LinkTarget, RecordData } from './types'
import { tKey } from '@/lib/i18n'

export interface RecordAction {
  title: string
  icon?: ReactNode
  color?: 'primary' | 'success' | 'error' | 'secondary'
  onClick: (record: RecordData) => void
  /** Rendered only when the record exists and this returns true. */
  show?: (record: RecordData) => boolean
}

/** A way to save the form, e.g. "Save as draft" / "Publish to parents": each may adjust the request body. */
export interface SubmitAction {
  title: string
  variant?: 'contained' | 'outlined'
  transform?: (body: RecordData) => RecordData
  /** Toast after saving (translation key); defaults to the page's message. */
  successMessage?: string
}

interface Props {
  /** Small caption above the title, e.g. "Ανακοινώσεις". */
  caption?: string
  /** What is being edited, in the genitive, e.g. "ανακοίνωσης" (the heading reads "Edit …"). */
  title?: string
  /** A heading of its own instead of "New / Edit / View …". */
  heading?: string
  /** Help text under the heading. */
  description?: string
  /** List to return to (back link, and after saving). */
  listLink?: LinkTarget
  mode: FormMode
  editor: RecordEditor
  groups: GroupConfig[]
  /** Called after the user changes a field, to reset fields that depend on it. Returns the updated record. */
  onFieldChange?: (field: string, value: unknown, record: RecordData) => RecordData
  /** Told after the user changes a field, for effects outside the form (e.g. loading another sheet). */
  onEdit?: (field: string, value: unknown) => void
  /** Buttons that save (default: a single "Save"). */
  submitActions?: SubmitAction[]
  successMessage?: string
  /** Stay on the page after saving instead of returning to the list. */
  stay?: boolean
  extraActions?: RecordAction[]
  hideSave?: boolean
  className?: string
  /** Content under the form (e.g. a recipients list). */
  children?: ReactNode
}

/**
 * Create / edit / view screen of one record, rendered from its groups of field metadata. The values live in the
 * editor's React Hook Form; errors show for fields the user has changed or left, and for every field once a save
 * is attempted.
 */
export default function RecordForm({
  caption, title, heading, description, listLink, mode, editor, groups, onFieldChange, onEdit, submitActions, successMessage,
  stay, extraActions = [], hideSave, className = 'mv-page', children,
}: Props) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [saveError, setSaveError] = useState('')
  const { form, record } = editor

  const readOnly = mode === 'view'
  const visibleGroups = groups
    .filter(group => !group.hidden)
    .map(group => ({ ...group, fields: group.fields.map(field => (readOnly ? { ...field, disabled: true } : field)) }))
  const allFields = visibleGroups.flatMap(group => group.fields)
  // Validation follows the fields on screen (the resolver reads them when it runs, after this render).
  useLayoutEffect(() => editor.setFields(allFields))
  const invalid = form.formState.submitCount > 0 && !recordSchema(allFields, record).safeParse(record).success
  const actions: SubmitAction[] = submitActions ?? [{ title: tKey('Save'), variant: 'contained' }]

  const changed = (field: string, value: unknown) => {
    if (onFieldChange) editor.setValues(onFieldChange(field, value, form.getValues()))
    onEdit?.(field, value)
  }

  const submit = (action: SubmitAction) => form.handleSubmit(async () => {
    setSaveError('')
    try {
      await editor.save(action.transform)
      successToast(t(action.successMessage ?? successMessage ?? tKey('Saved')))
      if (!stay && listLink) navigate(listLink)
    } catch (error) {
      setSaveError(apiErrorMessage(error) || t('Something went wrong, please try again'))
    }
  })()

  const pageHeading = heading ?? (title ? `${mode === 'new' ? t('Add') : mode === 'edit' ? t('Edit') : t('View')} ${title}` : '')

  return (
    <div className={className}>
      {listLink && <BackLink {...listLink} />}
      {(pageHeading || caption) && (
        <h1 className="mv-heading-l">
          {caption && <span className="mv-caption-l">{caption}</span>}
          {pageHeading}
        </h1>
      )}
      {description && <p className="mv-body-s">{description}</p>}

      {editor.opening ? <LinearProgress /> : (
        <FormProvider {...form}>
          <RecordChangeContext value={changed}>
            <form
              noValidate
              onSubmit={event => {
                event.preventDefault()
                if (!readOnly) submit(actions[0])
              }}
            >
              {editor.loading && <LinearProgress />}
              {visibleGroups.map((group, index) => (
                <FieldGroup key={group.title ?? index} title={group.title} description={group.description} fields={group.fields}
                  summary={group.summary} actions={group.actions} readOnly={readOnly} />
              ))}

              {children}

              <div className="mv-button-group">
                {!readOnly && !hideSave && actions.map((action, index) => (
                  <Button key={action.title} type={index === 0 ? 'submit' : 'button'} variant={action.variant ?? 'contained'}
                    disabled={editor.saving || !editor.dirty} onClick={index === 0 ? undefined : () => submit(action)}>
                    {editor.saving && actions.length === 1 ? t('Saving…') : t(action.title)}
                  </Button>
                ))}
                {record.id != null && extraActions.filter(action => !action.show || action.show(record)).map(action => (
                  <Button key={action.title} variant="contained" color={action.color ?? 'primary'} startIcon={action.icon}
                    onClick={() => action.onClick(record)}>
                    {t(action.title)}
                  </Button>
                ))}
              </div>
              <ErrorSummary message={saveError || (invalid ? t('Please correct the highlighted fields') : '')} />
            </form>
          </RecordChangeContext>
        </FormProvider>
      )}
      <ErrorSummary message={editor.loadError ? apiErrorMessage(editor.loadError) || t('Something went wrong, please try again') : ''} />
    </div>
  )
}
