import { Icon } from '../Icon'
import { s } from './wizard-styles'
import { formatBytes } from './wizard-utils'
import { Button } from '../Button'
import { useRef } from 'react'
import { cn } from '@internal/lib'
import { type WizardField } from '@internal/lib'
import { Upload } from '@internal/ui/icons'
// ─── File field ───────────────────────────────────────────────────────────────

export function FileField({
  field,
  value,
  onChange,
}: {
  field: WizardField
  value: File[]
  onChange: (files: File[]) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const hasFiles = value.length > 0

  return (
    <div>
      <div className={s.field.fileZone(hasFiles)} onClick={() => inputRef.current?.click()}>
        <input
          ref={inputRef}
          type="file"
          className={s.field.fileInput}
          accept={field.accept}
          multiple={field.multiple}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? [])
            onChange(field.multiple ? [...value, ...files] : files)
            e.target.value = ''
          }}
        />
        <Icon icon={Upload} className={s.field.fileIcon} />
        <p className={s.field.filePlaceholder}>{hasFiles ? 'Click to add more files' : 'Click to select a file'}</p>
        {field.accept && <p className={s.field.fileAccept}>{field.accept}</p>}
      </div>

      {hasFiles && (
        <ul className={s.field.fileList}>
          {value.map((file, i) => (
            <li key={i} className={s.field.fileItem}>
              <span className="truncate">{file.name}</span>
              <span className={s.field.fileSize}>{formatBytes(file.size)}</span>
              <Button
                unstyled
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onChange(value.filter((_, j) => j !== i))
                }}
                className="ml-1 text-subtle-foreground hover:text-destructive transition shrink-0"
                aria-label="Remove file"
              >
                ×
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ─── Generic field renderer ───────────────────────────────────────────────────

export function FieldRenderer({
  field,
  value,
  files,
  onChange,
  onFilesChange,
}: {
  field: WizardField
  value: string
  files: File[]
  onChange: (val: string) => void
  onFilesChange: (files: File[]) => void
}) {
  if (field.type === 'file') {
    return <FileField field={field} value={files} onChange={onFilesChange} />
  }

  if (field.type === 'textarea') {
    return (
      <textarea
        className={s.field.textarea}
        rows={4}
        placeholder={field.placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    )
  }

  if (field.type === 'select') {
    return (
      <select className={s.field.select} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select…</option>
        {(field.options ?? []).map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    )
  }

  const isNumber = field.type === 'number'
  return (
    <input
      type={isNumber ? 'number' : 'text'}
      className={cn(s.field.inputBase, isNumber ? s.field.inputNumber : s.field.inputText)}
      placeholder={field.placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}
