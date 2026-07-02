import { useRef, type RefObject } from 'react'

export type UseFileInputResult = {
  /** Forward to the `<FileInput>` primitive's `ref`. */
  ref: RefObject<HTMLInputElement | null>
  /** Opens the native file picker (call from a Button onClick). Stable across renders. */
  open: () => void
}

/**
 * The imperative trigger for a hidden `<FileInput>`. There is no visual file-input
 * primitive (the visible control is your own Button/dropzone) — this only bridges
 * "a control elsewhere needs to open the input". File config (accept/multiple/onFiles)
 * lives declaratively on `<FileInput>`:
 *
 *   const file = useFileInput()
 *   <Button onClick={file.open}>Upload</Button>
 *   <FileInput ref={file.ref} accept="image/*" multiple onFiles={(files) => …} />
 */
export function useFileInput(): UseFileInputResult {
  const ref = useRef<HTMLInputElement>(null)
  const open = () => ref.current?.click()
  return { ref, open }
}
