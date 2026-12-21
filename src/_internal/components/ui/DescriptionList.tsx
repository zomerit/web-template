import { cn, kitMessages } from '@internal/lib'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { Check, ContentCopy, OpenInNew } from './icons'
import { Box } from './layout/Box'
import { Flex } from './layout/Flex'
import { Grid } from './layout/Grid'
import { Link } from './Link'
import { Text } from './typography/Text'

type DescriptionItemType = 'text' | 'link' | 'external-link'

type DescriptionItem = {
  label: string
  value: ReactNode
  /** 'link' wraps value in an <a>; 'external-link' adds target=_blank + external icon */
  type?: DescriptionItemType
  /** URL — required when type is 'link' or 'external-link' */
  href?: string
  /** Show a copy button (left of the value) that writes copyValue (or string value) to clipboard */
  canCopy?: boolean
  /** Explicit text to copy; falls back to value when it is a plain string */
  copyValue?: string
  /** Extra ReactNode rendered after the value — e.g. a Badge or status pill */
  suffix?: ReactNode
}

/**
 * Max columns the list uses when it is wide enough. `1` never pairs items up: every one keeps the
 * list's full width, for a value too long to read in half of it — an address, a key, a sentence.
 */
type DescriptionColumns = 1 | 2 | 3 | 4

type DescriptionListProps = {
  items: DescriptionItem[]
  /** Max columns on wide screens; collapses responsively down to a single column */
  columns?: DescriptionColumns
  className?: string
}

// Max column count → a grid that steps down with the list's *own* width (container queries),
// not the window's: beside an open Sidebar and Aside a wide window still leaves a narrow card.
const COLS: Record<DescriptionColumns, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 @md:grid-cols-2',
  3: 'grid-cols-1 @md:grid-cols-2 @xl:grid-cols-3',
  4: 'grid-cols-1 @md:grid-cols-2 @3xl:grid-cols-4',
}

const s = {
  // overflow-hidden clips the first column's left border (offset into the grid's -ml-5 gutter)
  // and the last row's padding (pulled under the edge by -mb-5)
  root: '@container overflow-hidden',
  grid: (columns: DescriptionColumns) => cn('-ms-5 -mb-5', COLS[columns]),
  // pb on every cell keeps the left borders touching, so the separators read as one continuous
  // line; which cells end up on the last row depends on the width, so the grid clips it instead
  cell: 'min-w-0 border-s border-border ps-5 pe-5 pb-5',
  // text-sm so a Link value (which inherits font-size) matches the label-role value Text
  valueRow: 'min-w-0 text-sm',
  // wrap and break long values/URLs instead of truncating
  text: 'min-w-0 break-words',
  link: 'break-words',
  extIcon: 'shrink-0 inline ms-1',
}

function CopyButton({ value }: { value: string }) {
  const [done, setDone] = useState(false)
  return (
    <IconButton
      icon={done ? Check : ContentCopy}
      iconSize="md"
      size="sm"
      title={kitMessages().common.copyToClipboard}
      onClick={() => {
        navigator.clipboard.writeText(value)
        setDone(true)
        setTimeout(() => setDone(false), 1500)
      }}
      className={cn('shrink-0', done ? 'text-success hover:text-success' : 'text-secondary hover:text-secondary')}
    />
  )
}

function ItemValue({ item }: { item: DescriptionItem }) {
  const copyText = item.copyValue ?? (typeof item.value === 'string' ? item.value : '')
  const isLink = (item.type === 'link' || item.type === 'external-link') && item.href

  return (
    <Flex align="center" className={s.valueRow}>
      {item.canCopy && copyText && <CopyButton value={copyText} />}
      {isLink ? (
        <Link
          href={item.href}
          className={s.link}
          {...(item.type === 'external-link' ? { target: '_blank', rel: 'noreferrer' } : {})}
        >
          {item.value}
          {item.type === 'external-link' && <Icon icon={OpenInNew} size="sm" className={s.extIcon} />}
        </Link>
      ) : (
        <Text role="label" weight="normal" className={s.text}>
          {item.value}
        </Text>
      )}
      {item.suffix && <Box shrink={false}>{item.suffix}</Box>}
    </Flex>
  )
}

/**
 * Multi-column key-value info card — the "resource details" pattern from console-style UIs
 * (AWS console etc.). Responsive: collapses to fewer columns as its own width narrows; values
 * truncate within their column. For schema-driven display with format/hide logic, use
 * `ObjectViewer` instead.
 */
export function DescriptionList({ items, columns = 3, className }: DescriptionListProps) {
  return (
    <Box className={cn(s.root, className)}>
      <Grid className={s.grid(columns)}>
        {items.map((item) => (
          <Flex key={item.label} direction="column" gap="1" className={s.cell}>
            <Text role="label" weight="semibold" className={s.text}>
              {item.label}
            </Text>
            <ItemValue item={item} />
          </Flex>
        ))}
      </Grid>
    </Box>
  )
}
