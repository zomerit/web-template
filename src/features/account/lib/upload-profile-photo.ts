import { apiCompleteFileUpload, apiCreateFileUpload } from '@/generated'
import { errorMessage, uploadFile } from '@internal/lib'

/**
 * Uploads a prepared photo (see `prepareProfilePhoto`) and returns the finished file's id — the
 * `photoFileId` that `PATCH /account` takes. The file is private: the account's own session is
 * the only one given a URL for it.
 */
export async function uploadProfilePhoto(photo: File): Promise<string> {
  const file = await uploadFile(photo, {
    createUpload: async (args) => {
      const { data, error } = await apiCreateFileUpload({ body: args })
      if (!data) throw new Error(errorMessage(error, 'The photo could not be uploaded.'))
      return data
    },
    completeUpload: async (fileId) => {
      const { data, error } = await apiCompleteFileUpload({ path: { fileId }, body: {} })
      if (!data) throw new Error(errorMessage(error, 'The photo could not be uploaded.'))
      return data
    },
    allowedContentTypes: 'image/jpeg,image/png,image/webp,image/gif',
  })
  return file.id
}
