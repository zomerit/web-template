import { currentAppVersion, kitMessages } from '@internal/lib'
import { Check, ContentCopy } from '@internal/ui/icons'
import { useState } from 'react'
import { Icon } from '../ui'
import { DropdownMenuItem } from '../ui/DropdownMenu'

const s = {
  item: 'gap-2 text-xs text-subtle-foreground data-[highlighted]:text-muted-foreground',
  label: 'min-w-0 truncate',
  icon: 'ms-auto shrink-0',
}

/** Shown in place of a build id on a dev server, where the build plugin never runs. */
const DEV = 'dev'

/** A published build's id is its full commit sha — on screen, git's short form is enough. */
const SHORT_SHA = 7

/** The on-screen form of a build id: a commit sha shortened, anything else as it is. */
function displayBuild(build: string) {
  return /^[0-9a-f]{40}$/i.test(build) ? build.slice(0, SHORT_SHA) : build
}

type UserMenuBuildProps = {
  /**
   * App-specific lines added to what gets copied — an api version, the open project, whatever
   * the app knows that the kit cannot. Empty values are dropped.
   */
  details?: Record<string, string | null | undefined>
  /** The on-screen prefix before the build id. Defaults to "Version:". */
  labels?: { build?: string; copied?: string }
}

/**
 * The build this tab is running, as the last line of the account menu.
 *
 * It is not there for the user to police their own version — `installVersionCheck` already
 * tells them when a newer one is published. It is there so that "it's broken" can carry a
 * build with it: clicking copies the whole diagnostic blob, ready to paste into a bug report.
 */
export function UserMenuBuild({ details = {}, labels = {} }: UserMenuBuildProps) {
  const [copied, setCopied] = useState(false)
  const build = currentAppVersion() ?? DEV

  const copy = () => {
    const lines = [
      `Version: ${build}`,
      ...Object.entries(details)
        .filter(([, value]) => value?.trim())
        .map(([label, value]) => `${label}: ${value}`),
      `Page: ${window.location.href}`,
      `Browser: ${navigator.userAgent}`,
      `Time: ${new Date().toISOString()}`,
    ]
    // Best-effort: a browser that refuses the clipboard (insecure origin, denied permission)
    // must not break the menu. The (short) build id is on screen either way.
    void navigator.clipboard?.writeText(lines.join('\n')).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <DropdownMenuItem
      className={s.item}
      // Keep the menu open so the tick is visible — the same trick the theme toggle uses.
      onSelect={(e) => {
        e.preventDefault()
        copy()
      }}
    >
      <span className={s.label}>
        {copied
          ? (labels.copied ?? kitMessages().common.copied)
          : `${labels.build ?? kitMessages().layout.version} ${displayBuild(build)}`}
      </span>
      <Icon icon={copied ? Check : ContentCopy} size="xs" className={s.icon} />
    </DropdownMenuItem>
  )
}
