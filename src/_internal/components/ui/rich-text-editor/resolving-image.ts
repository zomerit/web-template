import { Image, type ImageOptions } from '@tiptap/extension-image'
import { fileIdFrom, type FileUrlResolver } from '@internal/lib'

type ResolvingImageOptions = ImageOptions & { resolveFile: FileUrlResolver | null }

/**
 * Swaps `Image` for a node view that resolves a `/files/<id>` reference to a readable URL on
 * the rendered `<img>` element only (RFC 0086 §4.2/§4.4a). **`node.attrs.src` is never
 * written** — that is the whole reason a node view exists rather than a transform pass:
 * `attrs.src` is what `@tiptap/markdown` serializes, so anything written there ends up in
 * `onChange` and then in the database (RFC 0086 §3.4/§3.1). An external or public image's
 * `src` already is its URL, so it is left untouched.
 */
export const ResolvingImage = Image.extend<ResolvingImageOptions>({
  addOptions() {
    return {
      ...this.parent?.(),
      resolveFile: null,
    }
  },

  addNodeView() {
    return ({ node, HTMLAttributes }) => {
      const img = document.createElement('img')
      for (const [key, value] of Object.entries(HTMLAttributes)) {
        if (key === 'src' || value == null) continue
        img.setAttribute(key, String(value))
      }

      const src = (node.attrs.src as string) ?? ''
      const fileId = fileIdFrom(src)

      if (!fileId) {
        img.src = src
        return { dom: img }
      }

      img.setAttribute('data-file-ref', fileId)
      img.classList.add('is-loading')

      const resolveFile = this.options.resolveFile
      const settle = (url: string | null) => {
        img.classList.remove('is-loading')
        if (url) img.src = url
        else img.classList.add('is-broken')
      }

      if (resolveFile) {
        resolveFile(fileId)
          .then(settle)
          .catch(() => settle(null))
      } else {
        settle(null)
      }

      return { dom: img }
    }
  },
})
