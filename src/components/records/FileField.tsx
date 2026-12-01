import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import FormHelperText from '@mui/material/FormHelperText'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import AttachFileIcon from '@mui/icons-material/AttachFile'
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import { acceptablePdf, MAX_PDF_BYTES, openPdf, uploadPdf, type UploadedFile } from '@/lib/files'
import { errorToast, toastApiError } from '@/lib/toast'
import type { FieldConfig } from './types'

interface Props {
  field: FieldConfig
  /** One file ({ id, title }) or, with `multiple`, a list of them. */
  value: unknown
  onChange: (value: UploadedFile | UploadedFile[] | null) => void
  locked: boolean
  error?: string
}

/**
 * PDF attachment(s): uploaded as soon as they are chosen and linked to the record when it is saved.
 * Each file opens on click; while editing a single file can be replaced or removed, a list grows and shrinks.
 */
export default function FileField({ field, value, onChange, locked, error }: Props) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const files: UploadedFile[] = field.multiple ? (Array.isArray(value) ? value : []) : value ? [value as UploadedFile] : []
  const maxBytes = field.maxBytes ?? MAX_PDF_BYTES
  const limits = t('Only PDF files, up to', { size: Math.round(maxBytes / 1024 / 1024) })
  const labelId = `field-${field.id}-label`
  const helpId = `field-${field.id}-help`

  const open = (file: UploadedFile) => openPdf(file).catch(toastApiError)

  const choose = async (file: File | undefined) => {
    if (!file) return
    if (!acceptablePdf(file, maxBytes)) {
      errorToast(limits)
      return
    }
    setUploading(true)
    try {
      const uploaded = await uploadPdf(file)
      onChange(field.multiple ? [...files, uploaded] : uploaded)
    } catch (uploadError) {
      toastApiError(uploadError)
    } finally {
      setUploading(false)
    }
  }

  if (locked && !files.length) return null

  // Read-only single file: one clear "Open PDF" action.
  if (locked && !field.multiple) {
    return (
      <div className="mv-file-field">
        {field.label && <span className="mv-file-field__label">{field.label}</span>}
        <Button variant="outlined" size="small" startIcon={<PictureAsPdfIcon />} onClick={() => open(files[0])}>
          {t('Open PDF')}
        </Button>
        <span className="mv-body-s" style={{ margin: 0 }}>{files[0].title}</span>
      </div>
    )
  }

  return (
    <div className="mv-file-field">
      {field.label && <span id={labelId} className="mv-file-field__label">{field.label}</span>}
      {files.length > 0 && (
        <ul className="mv-file-list" aria-labelledby={field.label ? labelId : undefined}>
          {files.map(file => (
            <li key={file.id} className="mv-file-field__file">
              <PictureAsPdfIcon color="error" />
              <button type="button" className="mv-file-field__name" onClick={() => open(file)}>{file.title}</button>
              {!locked && !field.multiple && (
                <>
                  <Button variant="outlined" size="small" disabled={uploading} onClick={() => input.current?.click()}>{t('Replace PDF')}</Button>
                  <Button size="small" disabled={uploading} onClick={() => onChange(null)}>{t('Remove PDF')}</Button>
                </>
              )}
              {!locked && field.multiple && (
                <Tooltip title={t('Delete')}>
                  <IconButton aria-label={`${t('Delete')} ${file.title}`} onClick={() => onChange(files.filter(f => f.id !== file.id))}>
                    <DeleteOutlineIcon />
                  </IconButton>
                </Tooltip>
              )}
            </li>
          ))}
        </ul>
      )}
      {!locked && (field.multiple || !files.length) && (
        <Button variant="outlined" startIcon={<AttachFileIcon />} disabled={uploading} onClick={() => input.current?.click()}
          aria-describedby={`${field.label ? labelId : ''} ${helpId}`.trim()}>
          {uploading ? t('Uploading…') : t('Choose PDF')}
        </Button>
      )}
      {!locked && (
        <>
          <input ref={input} type="file" accept={field.accept ?? 'application/pdf,.pdf'} hidden data-testid={field.testId}
            onChange={event => {
              choose(event.target.files?.[0])
              event.target.value = '' // allow choosing the same file again
            }} />
          <span id={helpId} className="mv-body-s" style={{ margin: 0 }}>{limits}</span>
        </>
      )}
      {error && <FormHelperText error>{error}</FormHelperText>}
    </div>
  )
}
