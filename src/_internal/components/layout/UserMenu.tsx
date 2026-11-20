import { Fragment, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTheme, type ThemePreference } from '@internal/contexts/ThemeContext'
import { cn, kitMessages } from '@internal/lib'
import { AccountCircle, Contrast, DarkMode, DesktopWindows, LightMode, RestartAlt } from '@internal/ui/icons'
import {
  Avatar,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  Icon,
} from '../ui'
import { useNavOverflow, useNavSlotPlacement } from './nav-slot-placement'
import type { NavItem, UserMenuIdentity, UserMenuItem } from './types'
import { tourAnchor } from '../tour/anchors'

const s = {
  trigger: 'hit-area rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  avatar: 'flex w-9 h-9 rounded-full cursor-pointer select-none overflow-hidden',
  avatarFallback: 'rounded-full bg-primary text-primary-foreground text-xs font-bold',
  // No photo and no initials to show: account_circle draws its own disc, so it
  // fills the avatar directly rather than sitting on a bg-muted chip.
  avatarEmpty: 'rounded-full text-muted-foreground',
  name: 'min-w-0 truncate text-[13px] font-medium text-foreground',
  // Compact bottom bar: no label — the avatar is as tall as a bar link's glyph + gap + label
  // (32 + 4 + 10 = 46px), so it fills the cell and sits level with its neighbours.
  bar: {
    trigger:
      'flex flex-col items-center justify-center gap-1 flex-1 h-full rounded-lg text-subtle-foreground hover:text-foreground data-[state=open]:text-foreground transition-colors duration-fast focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    avatar: 'size-[46px] shrink-0',
  },
}

interface UserMenuLabels {
  /** The submenu holding the theme choice and high contrast. Defaults to "Theme". */
  theme?: string
  light?: string
  dark?: string
  /** Follow the OS setting. Defaults to "System". */
  system?: string
  /** The high-contrast (WCAG AAA) toggle, a checkbox item. Defaults to "High contrast". */
  highContrast?: string
  /** Accessible name of the avatar in the compact bottom bar (no visible label). Defaults to "Account". */
  account?: string
  /** The built-in item that reloads the app from the server. Defaults to "Restart". */
  restart?: string
}

interface UserMenuProps {
  identity: UserMenuIdentity
  /** Declarative app items (Account, Feedback, Log off, …). */
  items?: UserMenuItem[]
  /**
   * Responsive nav items folded in at compact width (RFC 0030 §4.1). Defaults to what NavRibbon's
   * bottom bar couldn't fit; they render right after the first app item (Account).
   */
  overflowItems?: NavItem[]
  labels?: UserMenuLabels
  /** Render the identity name alongside the avatar in the trigger. */
  showName?: boolean
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  sideOffset?: number
  triggerClassName?: string
  avatarClassName?: string
  avatarFallbackClassName?: string
  nameClassName?: string
  /**
   * A quiet last line below Log off — what the app is, rather than something to do. Pass
   * `<UserMenuBuild>` here for the running build; anything else is the app's own business.
   */
  footer?: ReactNode
}

/** Split a flat item list into contiguous groups so we can separate them. */
function partitionByGroup(items: UserMenuItem[]): UserMenuItem[][] {
  const groups: UserMenuItem[][] = []
  let lastGroup: string | undefined
  for (const item of items) {
    if (groups.length === 0 || item.group !== lastGroup) groups.push([])
    groups[groups.length - 1].push(item)
    lastGroup = item.group
  }
  return groups
}

/**
 * Managed user/account menu shown at the end of the nav (RFC 0030 §4.1). Owns the
 * avatar trigger, the built-in theme submenu, and responsive nav overflow, so the
 * layout modes no longer hand-roll a standalone theme button or account menu.
 */
export function UserMenu({
  identity,
  items = [],
  overflowItems: overflowItemsProp,
  labels = {},
  showName = false,
  side,
  align = 'end',
  sideOffset = 8,
  triggerClassName,
  avatarClassName,
  avatarFallbackClassName,
  nameClassName,
  footer,
}: UserMenuProps) {
  const navigate = useNavigate()
  const { theme, preference, setPreference, contrast, toggleContrast } = useTheme()
  const themeOptions = [
    { value: 'light', label: labels.light ?? 'Light', icon: LightMode },
    { value: 'dark', label: labels.dark ?? 'Dark', icon: DarkMode },
    { value: 'system', label: labels.system ?? 'System', icon: DesktopWindows },
  ] as const

  const inBar = useNavSlotPlacement() === 'bottom-bar'
  const contextOverflow = useNavOverflow()
  const overflowItems = overflowItemsProp ?? contextOverflow

  const appItems = items.filter((i) => !i.destructive)
  const destructiveItems = items.filter((i) => i.destructive)
  const appGroups = partitionByGroup(appItems)

  const runItem = (item: UserMenuItem) => {
    item.onSelect?.()
    if (item.href) navigate(item.href)
  }

  // Always closed by a separator — the kit's Theme submenu follows whatever comes last.
  const overflowSection = (separatorBefore: boolean) =>
    overflowItems.length > 0 && (
      <>
        {separatorBefore && <DropdownMenuSeparator />}
        {overflowItems.map((item) => (
          <DropdownMenuItem key={item.href} onSelect={() => navigate(item.href)}>
            <Icon icon={item.icon} size="sm" />
            {item.label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
      </>
    )

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={inBar ? s.bar.trigger : (triggerClassName ?? s.trigger)}
        data-part={inBar ? 'bar-trigger' : undefined}
        // Named wherever the trigger shows no name of its own — otherwise its accessible name is just
        // the initials ("AL"), which says nothing to a screen reader and nothing a journey can find.
        aria-label={
          inBar || !(showName && identity.name) ? (labels.account ?? kitMessages().layout.account) : undefined
        }
        {...tourAnchor.userMenu}
      >
        <Avatar
          src={identity.photoUrl}
          className={inBar ? cn(avatarClassName ?? s.avatar, s.bar.avatar) : (avatarClassName ?? s.avatar)}
          // Initials keep the caller's coloured chip; the empty state (no photo, no
          // initials — or a photo that fails to load) gets the neutral grey glyph.
          fallbackClassName={identity.fallback ? (avatarFallbackClassName ?? s.avatarFallback) : s.avatarEmpty}
        >
          {identity.fallback ?? <Icon icon={AccountCircle} className="h-full w-full" />}
        </Avatar>
        {!inBar && showName && identity.name && <span className={nameClassName ?? s.name}>{identity.name}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent side={side ?? (inBar ? 'top' : undefined)} align={align} sideOffset={sideOffset}>
        {/* Declarative app items, separated by group. The responsive nav overflow (compact width
            only) sits right after the first item — Account — in a section of its own. */}
        {appGroups.map((group, idx) => (
          <Fragment key={group[0]?.group ?? idx}>
            {idx > 0 && <DropdownMenuSeparator />}
            {group.map((item, itemIdx) => (
              <Fragment key={item.label}>
                <DropdownMenuItem onSelect={() => runItem(item)}>
                  {item.icon && <Icon icon={item.icon} size="sm" />}
                  {item.label}
                </DropdownMenuItem>
                {idx === 0 && itemIdx === 0 && overflowSection(true)}
              </Fragment>
            ))}
          </Fragment>
        ))}
        {appGroups.length === 0 && overflowSection(false)}

        {/* Built-in: theme submenu (kit-owned) — Light / Dark / System, then high contrast, the
            WCAG AAA alternate theme (7:1 text). Picking one applies it and closes the menu. */}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Icon icon={theme === 'dark' ? DarkMode : LightMode} size="sm" />
            {labels.theme ?? kitMessages().layout.theme}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup value={preference} onValueChange={(v) => setPreference(v as ThemePreference)}>
              {themeOptions.map((option) => (
                <DropdownMenuRadioItem key={option.value} value={option.value}>
                  <Icon icon={option.icon} size="sm" />
                  {option.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem checked={contrast === 'more'} onSelect={toggleContrast}>
              <Icon icon={Contrast} size="sm" />
              {labels.highContrast ?? kitMessages().layout.highContrast}
            </DropdownMenuCheckboxItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        {/* Built-in: restart. A full reload is the one move that guarantees both halves of "start
            clean": the newest published build (no waiting on `installVersionCheck`'s interval) and
            every piece of data fetched fresh from the server, with no in-memory state carried over.
            Preferences (theme, layout) and the sign-in live in storage, so they survive it. */}
        <DropdownMenuItem onSelect={() => window.location.reload()}>
          <Icon icon={RestartAlt} size="sm" />
          {labels.restart ?? kitMessages().layout.restart}
        </DropdownMenuItem>

        {/* Destructive items (Log off) pinned to the bottom. */}
        {destructiveItems.length > 0 && (
          <>
            <DropdownMenuSeparator />
            {destructiveItems.map((item) => (
              <DropdownMenuItem key={item.label} destructive onSelect={() => runItem(item)}>
                {item.icon && <Icon icon={item.icon} size="sm" />}
                {item.label}
              </DropdownMenuItem>
            ))}
          </>
        )}

        {/* App footer (the running build, typically) — last, and never an action. */}
        {footer && (
          <>
            <DropdownMenuSeparator />
            {footer}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
