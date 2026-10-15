import api from './api'

export const MAX_PDF_BYTES = 10 * 1024 * 1024

/** A PDF (by type or name) no larger than the limit; the API still checks the content. */
export const acceptablePdf = (file: File, maxBytes = MAX_PDF_BYTES) =>
  (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) && file.size <= maxBytes

export interface UploadedFile {
  id: number
  title: string
}

/** Uploads a PDF (the API checks it really is one) and returns the stored file's id and name. */
export async function uploadPdf(file: File): Promise<UploadedFile> {
  const form = new FormData()
  form.append('file', file)
  form.append('type', 'pdf')
  const { data } = await api.post<UploadedFile>('files/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } })
  return { id: data.id, title: data.title || file.name }
}

/**
 * Files need the access token, so the PDF is fetched and opened from memory. The tab is opened first,
 * inside the click, so popup blockers allow it.
 */
export async function openPdf(file: UploadedFile) {
  const tab = window.open('', '_blank')
  try {
    const { data } = await api.get<Blob>(`files/${file.id}`, { responseType: 'blob' })
    const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }))
    if (tab) tab.location.href = url
    else window.location.href = url
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    tab?.close()
    throw error
  }
}
