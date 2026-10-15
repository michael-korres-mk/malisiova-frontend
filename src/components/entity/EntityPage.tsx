import { useState, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import { apiErrorMessage } from '@/lib/api'
import { successToast } from '@/lib/toast'
import BackLink from '@/components/common/BackLink'
import ErrorSummary from '@/components/common/ErrorSummary'
import FormSection from './FormSection'
import { formErrors } from './fieldUtils'
import type { EntityEditor, EntityMode } from './useEntityEditor'
import type { Entity, LinkTarget, SectionConfig } from './types'

export interface EntityPageAction {
  title: string
  icon?: ReactNode
  color?: 'primary' | 'success' | 'error' | 'secondary'
  onClick: (entity: Entity) => void
  /** Rendered only when the record exists and this returns true. */
  show?: (entity: Entity) => boolean
}

/** A way to save the form, e.g. "Save as draft" / "Publish to parents": each may adjust the request body. */
export interface SubmitAction {
  title: string
  variant?: 'contained' | 'outlined'
  transform?: (body: Entity) => Entity
  /** Toast after saving (translation key); defaults to the page's message. */
  successMessage?: string
}

interface Props {
  /** Small caption above the title, e.g. "Ανακοινώσεις - Ειδοποιήσεις". */
  caption?: string
  /** What is being edited, in the genitive, e.g. "Ανακοίνωσης" (the heading reads "Edit …"). */
  title?: string
  /** A heading of its own instead of "Insert / Edit / View …". */
  heading?: string
  /** Help text under the heading. */
  description?: string
  /** List to return to (back link, and after saving). */
  listLink?: LinkTarget
  mode: EntityMode
  editor: EntityEditor
  sections: SectionConfig[]
  /** Called after a field changes, to reset fields that depend on it. Returns the updated entity. */
  onFieldChange?: (field: string, value: unknown, entity: Entity) => Entity
  /** Told after the user changes a field, for effects outside the form (e.g. loading another sheet). */
  onEdit?: (field: string, value: unknown) => void
  /** Buttons that save (default: a single "Save"). */
  submitActions?: SubmitAction[]
  successMessage?: string
  /** Stay on the page after saving instead of returning to the list. */
  stay?: boolean
  extraActions?: EntityPageAction[]
  hideSave?: boolean
  className?: string
  /** Content under the form (e.g. a recipients list). */
  children?: ReactNode
}

/** Generic create / edit / view screen of one record, rendered from its sections of field metadata. */
export default function EntityPage({
  caption, title, heading, description, listLink, mode, editor, sections, onFieldChange, onEdit, submitActions, successMessage,
  stay, extraActions = [], hideSave, className = 'mv-page', children,
}: Props) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [submitted, setSubmitted] = useState(false)
  const [saveError, setSaveError] = useState('')

  const readOnly = mode === 'view'
  const visibleSections = sections
    .filter(section => !section.hidden)
    .map(section => ({ ...section, fields: section.fields.map(field => (readOnly ? { ...field, disabled: true } : field)) }))
  const allFields = visibleSections.flatMap(section => section.fields)
  const errors = formErrors(allFields, editor.entity)
  const shownErrors = Object.fromEntries(Object.entries(errors).filter(([id]) => submitted || touched[id]))
  const actions: SubmitAction[] = submitActions ?? [{ title: 'Save', variant: 'contained' }]

  const change = (field: string, value: unknown) => {
    // Functional update: grid cells and auto-selected options may change several fields in one render.
    editor.setEntity(current => {
      const next = { ...current, [field]: value }
      return onFieldChange ? onFieldChange(field, value, next) : next
    })
    setTouched(current => ({ ...current, [field]: true }))
    onEdit?.(field, value)
  }

  const submit = async (action: SubmitAction) => {
    setSubmitted(true)
    if (Object.keys(errors).length) return
    setSaveError('')
    try {
      await editor.save(action.transform)
      successToast(t(action.successMessage ?? successMessage ?? 'Save completed successfully'))
      if (stay) {
        setSubmitted(false)
        setTouched({})
      } else if (listLink) {
        navigate(listLink)
      }
    } catch (error) {
      setSaveError(apiErrorMessage(error) || t('Something went wrong, please try again'))
    }
  }

  const pageHeading = heading ?? (title ? `${mode === 'insert' ? t('Insert') : mode === 'edit' ? t('Edit') : t('View')} ${title}` : '')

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
        <form
          noValidate
          onSubmit={event => {
            event.preventDefault()
            if (!readOnly) submit(actions[0])
          }}
        >
          {editor.loading && <LinearProgress />}
          {visibleSections.map((section, index) => (
            <FormSection key={section.title ?? index} title={section.title} description={section.description} fields={section.fields}
              entity={editor.entity} onChange={change} errors={shownErrors} onBlur={id => setTouched(current => ({ ...current, [id]: true }))}
              summary={section.summary} actions={section.actions} onEntityChange={editor.setEntity} readOnly={readOnly} />
          ))}

          {children}

          <div className="mv-button-group">
            {!readOnly && !hideSave && actions.map((action, index) => (
              <Button key={action.title} type={index === 0 ? 'submit' : 'button'} variant={action.variant ?? 'contained'}
                disabled={editor.saving || !editor.dirty} onClick={index === 0 ? undefined : () => submit(action)}>
                {editor.saving && actions.length === 1 ? t('Saving…') : t(action.title)}
              </Button>
            ))}
            {editor.entity.id != null && extraActions.filter(action => !action.show || action.show(editor.entity)).map(action => (
              <Button key={action.title} variant="contained" color={action.color ?? 'primary'} startIcon={action.icon}
                onClick={() => action.onClick(editor.entity)}>
                {t(action.title)}
              </Button>
            ))}
          </div>
          <ErrorSummary message={saveError || (submitted && Object.keys(errors).length ? t('Please correct the highlighted fields') : '')} />
        </form>
      )}
      <ErrorSummary message={editor.loadError ? apiErrorMessage(editor.loadError) || t('Something went wrong, please try again') : ''} />
    </div>
  )
}
