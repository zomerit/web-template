import { $t } from '@/app/i18n'
import { AccountCircle } from '@/icons'
import { errorMessage, isServiceOn, useFileInput } from '@internal/lib'
import {
  Avatar,
  Button,
  Callout,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FileInput,
  Flex,
  Form,
  Icon,
  type Field,
} from '@internal/ui'
import { useEffect, useState } from 'react'
import { accountInitials, prepareProfilePhoto } from '../lib'
import { useAccountStore } from '../store'
import type { AccountDto } from '../types'

const s = {
  content: 'max-w-md',
  avatar: 'w-20 h-20 rounded-full',
  avatarInitials: 'rounded-full bg-primary text-primary-foreground text-2xl font-bold',
  avatarEmpty: 'rounded-full text-muted-foreground',
}

type ProfileDraft = {
  firstName: string
  lastName: string
  email: string
  mobile: string
}

// Digits with the usual separators, an optional leading +. Deliberately loose: numbering plans
// differ too much for a stricter check to be right everywhere.
const MOBILE_PATTERN = /^\+?[\d\s().-]{6,20}$/

const FIELDS: Field<ProfileDraft>[] = [
  { key: 'firstName', label: $t.profile.firstName },
  { key: 'lastName', label: $t.profile.lastName },
  { key: 'email', label: $t.profile.email, readOnly: true, span: 2, comment: $t.profile.emailComment },
  {
    key: 'mobile',
    label: $t.profile.mobile,
    placeholder: $t.profile.mobilePlaceholder,
    span: 2,
    validate: (value) => {
      const mobile = value.trim()
      return mobile && !MOBILE_PATTERN.test(mobile) ? $t.profile.mobileInvalid : null
    },
  },
]

function toDraft(account: AccountDto | null): ProfileDraft {
  return {
    firstName: account?.firstName ?? '',
    lastName: account?.lastName ?? '',
    email: account?.email ?? '',
    mobile: account?.mobile ?? '',
  }
}

type ProfileDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Edits the signed-in account's name, phone number and photo — opened from the user menu. */
export function ProfileDialog({ open, onOpenChange }: ProfileDialogProps) {
  return (
    // Sized to the form at compact width — `large` leaves a short sheet's Save below the screen.
    <Dialog open={open} onOpenChange={onOpenChange} mobileDetent="content">
      <DialogContent className={s.content}>
        <DialogHeader>
          <DialogTitle>{$t.profile.title}</DialogTitle>
          <DialogDescription>{$t.profile.description}</DialogDescription>
        </DialogHeader>
        {/* Mounted per opening, so a cancelled edit never survives into the next one. */}
        {open && <ProfileEditor onSaved={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function ProfileEditor({ onSaved }: { onSaved: () => void }) {
  const account = useAccountStore((st) => st.account)
  const saving = useAccountStore((st) => st.saving)
  const updateProfile = useAccountStore((st) => st.updateProfile)

  // Seeded once: a stable reference, so Form never re-seeds its draft over the user's edits.
  const [draft] = useState(() => toDraft(account))
  // undefined keeps the current photo, null removes it, a File replaces it when saved.
  const [photo, setPhoto] = useState<File | null | undefined>(undefined)
  const [preview, setPreview] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const { ref: photoInput, open: openPhotoPicker } = useFileInput()
  const photosOn = isServiceOn('files')

  // Each preview is an object URL holding the picked blob — release it once it is replaced.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  const shownPhoto = photo === undefined ? account?.photoUrl : preview
  const initials = accountInitials(account)

  const pickPhoto = async (file: File) => {
    setPhotoError(null)
    try {
      const prepared = await prepareProfilePhoto(file)
      setPhoto(prepared)
      setPreview(URL.createObjectURL(prepared))
    } catch (e) {
      setPhotoError(errorMessage(e, 'That picture could not be read.'))
    }
  }

  const removePhoto = () => {
    setPhotoError(null)
    setPhoto(null)
    setPreview(null)
  }

  const save = async (value: ProfileDraft) => {
    setSaveError(null)
    const problem = await updateProfile({
      firstName: value.firstName.trim() || null,
      lastName: value.lastName.trim() || null,
      mobile: value.mobile.trim() || null,
      photo,
    })
    if (problem) setSaveError(problem)
    else onSaved()
  }

  return (
    <Flex direction="column" gap="5">
      <Flex direction="column" gap="3">
        <Flex align="center" gap="4">
          <Avatar src={shownPhoto} className={s.avatar} fallbackClassName={initials ? s.avatarInitials : s.avatarEmpty}>
            {initials ?? <Icon icon={AccountCircle} className="h-full w-full" />}
          </Avatar>
          {/* The photo is kept by the Files service (RFC 0127): without it there is nothing to change. */}
          {photosOn && (
          <Flex gap="2" wrap="wrap">
            <Button type="button" variant="outline" size="sm" onClick={openPhotoPicker}>
              {shownPhoto ? $t.profile.changePhoto : $t.profile.addPhoto}
            </Button>
            {shownPhoto && (
              <Button type="button" variant="ghost" size="sm" onClick={removePhoto}>
                {$t.profile.removePhoto}
              </Button>
            )}
          </Flex>
          )}
          <FileInput
            ref={photoInput}
            accept="image/*"
            aria-label={$t.profile.photo}
            onFiles={(files) => pickPhoto(files[0])}
          />
        </Flex>
        {photoError && (
          <Callout.Root color="destructive" size="1">
            <Callout.Text>{photoError}</Callout.Text>
          </Callout.Root>
        )}
      </Flex>

      <Form
        fields={FIELDS}
        value={draft}
        columns={2}
        onSubmit={save}
        submitting={saving}
        submitLabel={$t.profile.save}
        error={saveError}
      />
    </Flex>
  )
}
