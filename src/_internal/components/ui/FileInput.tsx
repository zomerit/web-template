import { cn } from '@internal/lib'
import type { ChangeEvent, ComponentPropsWithRef } from 'react'

export interface FileInputProps extends Omit<ComponentPropsWithRef<'input'>, 'type'> {
  /** Called with the picked files (never empty). The input is reset afterwards so picking the same file again still fires. */
  onFiles?: (files: File[]) => void
}

/**
 * A visually hidden `<input type="file">` that owns file extraction. There is no
 * visible file-input affordance in the kit — the visible control is your own
 * `Button`/dropzone, which calls `open()`. Pair with `useFileInput` (@internal/lib),
 * which gives you the `ref` to forward here and the `open()` trigger:
 *
 *   const file = useFileInput()
 *   <Button onClick={file.open}>Upload</Button>
 *   <FileInput ref={file.ref} accept="image/*" onFiles={(files) => …} />
 *
 * `type="file"` and the hidden styling are owned here so call sites never repeat them.
 */
export function FileInput({ onFiles, onChange, className, ...props }: FileInputProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    if (files.length) onFiles?.(files)
    e.target.value = ''
    onChange?.(e)
  }
  return <input type="file" className={cn('hidden', className)} onChange={handleChange} {...props} />
}
