import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import Underline from '@tiptap/extension-underline'
import Placeholder from '@tiptap/extension-placeholder'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import FormatBoldIcon from '@mui/icons-material/FormatBold'
import FormatItalicIcon from '@mui/icons-material/FormatItalic'
import FormatUnderlinedIcon from '@mui/icons-material/FormatUnderlined'
import StrikethroughSIcon from '@mui/icons-material/StrikethroughS'
import FormatAlignLeftIcon from '@mui/icons-material/FormatAlignLeft'
import FormatAlignCenterIcon from '@mui/icons-material/FormatAlignCenter'
import FormatAlignRightIcon from '@mui/icons-material/FormatAlignRight'
import FormatAlignJustifyIcon from '@mui/icons-material/FormatAlignJustify'
import { tKey } from '@/lib/i18n'

interface Props {
  value?: string
  onChange: (html: string) => void
  label?: string
  error?: string
  placeholder?: string
}

/** Rich text (bold, italic, underline, strike, alignment), kept as HTML. */
export default function RichTextEditor({ value = '', onChange, label, error, placeholder }: Props) {
  const { t } = useTranslation()
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder: placeholder ?? '' }),
    ],
    content: value,
    onUpdate: ({ editor: current }) => onChange(current.isEmpty ? '' : current.getHTML()),
  })

  // Keep the editor in step when the value is replaced from outside (e.g. the record finished loading).
  useEffect(() => {
    if (editor && value !== editor.getHTML() && !(value === '' && editor.isEmpty)) {
      editor.commands.setContent(value, false)
    }
  }, [editor, value])

  const tools = editor
    ? [
        { title: tKey('Bold'), icon: <FormatBoldIcon />, active: editor.isActive('bold'), run: () => editor.chain().focus().toggleBold().run() },
        { title: tKey('Italic'), icon: <FormatItalicIcon />, active: editor.isActive('italic'), run: () => editor.chain().focus().toggleItalic().run() },
        { title: tKey('Underline'), icon: <FormatUnderlinedIcon />, active: editor.isActive('underline'), run: () => editor.chain().focus().toggleUnderline().run() },
        { title: tKey('Strikethrough'), icon: <StrikethroughSIcon />, active: editor.isActive('strike'), run: () => editor.chain().focus().toggleStrike().run() },
        { title: tKey('Align left'), icon: <FormatAlignLeftIcon />, active: editor.isActive({ textAlign: 'left' }), run: () => editor.chain().focus().setTextAlign('left').run() },
        { title: tKey('Align center'), icon: <FormatAlignCenterIcon />, active: editor.isActive({ textAlign: 'center' }), run: () => editor.chain().focus().setTextAlign('center').run() },
        { title: tKey('Align right'), icon: <FormatAlignRightIcon />, active: editor.isActive({ textAlign: 'right' }), run: () => editor.chain().focus().setTextAlign('right').run() },
        { title: tKey('Justify'), icon: <FormatAlignJustifyIcon />, active: editor.isActive({ textAlign: 'justify' }), run: () => editor.chain().focus().setTextAlign('justify').run() },
      ]
    : []

  return (
    <div className="mv-rich-editor">
      {label && <div className="mv-rich-editor__label">{label}</div>}
      <div className={error ? 'mv-rich-editor__box has-error' : 'mv-rich-editor__box'}>
        <div className="mv-rich-editor__toolbar" role="toolbar" aria-label={label}>
          {tools.map(tool => (
            <Tooltip key={tool.title} title={t(tool.title)}>
              <IconButton size="small" aria-label={t(tool.title)} aria-pressed={tool.active} color={tool.active ? 'primary' : 'default'}
                onClick={tool.run}>
                {tool.icon}
              </IconButton>
            </Tooltip>
          ))}
        </div>
        <EditorContent editor={editor} className="mv-rich-editor__content" aria-label={label} />
      </div>
      {error && <div className="mv-rich-editor__error">{error}</div>}
    </div>
  )
}
