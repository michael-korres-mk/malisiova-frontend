import DOMPurify from 'dompurify'

/** Renders staff-written rich text (announcements, materials) after sanitising it. */
export default function RichText({ html, className }: { html?: string | null; className?: string }) {
  if (!html) return null
  return <div className={['mv-rich-text', className].filter(Boolean).join(' ')} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />
}
