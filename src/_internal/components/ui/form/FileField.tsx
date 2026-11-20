import { kitMessages, uploadFile, useFileInput } from '@internal/lib'
import { useState } from 'react'
import { AttachmentChips, type AttachmentChipItem } from '../AttachmentChips'
import { Button } from '../Button'
import { FileInput } from '../FileInput'
import { Flex } from '../layout/Flex'
import { AttachFile } from '../icons'
import type { FieldUpload, FileFieldValue } from './types'

/** Keys for uploads in flight, unique for the page's life. */
let pendingCount = 0

type Pending = { key: string; name: string; size: number; error?: string }

type Props = {
  upload: FieldUpload | undefined
  value: unknown
  onChange: (value: FileFieldValue | FileFieldValue[] | null) => void
  disabled: boolean
  id: string
  describedBy?: string
  /** Turns the field busy while an upload runs, so the form waits for it. */
  onBusyChange?: (busy: boolean) => void
}

function asList(value: unknown): FileFieldValue[] {
  if (Array.isArray(value)) return value as FileFieldValue[]
  return value && typeof value === 'object' && 'id' in value ? [value as FileFieldValue] : []
}

/**
 * A `file` field (RFC 0151 §4.4): picks files, uploads each through `uploadFile` with the field's
 * `upload` calls, and holds the finished files. The bytes go straight to storage, never through
 * the form.
 */
export function FileField({ upload, value, onChange, disabled, id, describedBy, onBusyChange }: Props) {
  const { ref: pickerRef, open: openPicker } = useFileInput()
  const [pending, setPending] = useState<Pending[]>([])
  const files = asList(value)
  const multiple = Boolean(upload?.multiple)

  async function start(picked: File[]) {
    if (!upload) return
    const batch = (multiple ? picked : picked.slice(0, 1)).map((file) => ({
      file,
      key: `pending-${++pendingCount}`,
    }))
    setPending((p) => [...p, ...batch.map(({ file, key }) => ({ key, name: file.name, size: file.size }))])
    onBusyChange?.(true)
    const done: FileFieldValue[] = []
    for (const { file, key } of batch) {
      let fileId = ''
      try {
        await uploadFile(file, {
          createUpload: async (args) => {
            const created = await upload.createUpload(args)
            fileId = created.fileId
            return created
          },
          completeUpload: upload.completeUpload,
          maxSizeMb: upload.maxSizeMb,
          allowedContentTypes: upload.allowedContentTypes,
        })
        done.push({
          id: fileId,
          name: file.name,
          size: file.size,
          contentType: file.type || 'application/octet-stream',
        })
        setPending((p) => p.filter((item) => item.key !== key))
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        setPending((p) => p.map((item) => (item.key === key ? { ...item, error: message } : item)))
      }
    }
    onBusyChange?.(false)
    if (done.length === 0) return
    onChange(multiple ? [...files, ...done] : done[0])
  }

  function remove(key: string) {
    if (pending.some((item) => item.key === key)) {
      setPending((p) => p.filter((item) => item.key !== key))
      return
    }
    const next = files.filter((file) => file.id !== key)
    onChange(multiple ? next : null)
  }

  const chips: AttachmentChipItem[] = [
    ...files.map((file) => ({ key: file.id, name: file.name, size: file.size, status: 'ready' as const })),
    ...pending.map((item) => ({
      key: item.key,
      name: item.name,
      size: item.size,
      status: item.error ? ('failed' as const) : ('uploading' as const),
      error: item.error,
    })),
  ]

  const canPick = multiple || (files.length === 0 && pending.every((item) => item.error))
  return (
    <Flex direction="column" gap="2" align="start">
      <AttachmentChips attachments={chips} onRemove={disabled ? undefined : remove} />
      {canPick && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          startIcon={AttachFile}
          id={id}
          aria-describedby={describedBy}
          disabled={disabled || !upload}
          onClick={openPicker}
        >
          {multiple ? kitMessages().form.chooseFiles : kitMessages().form.chooseFile}
        </Button>
      )}
      <FileInput
        ref={pickerRef}
        multiple={multiple}
        accept={upload?.allowedContentTypes?.replace(/![^,]*,?/g, '') || undefined}
        onFiles={(picked) => void start(picked)}
      />
    </Flex>
  )
}
