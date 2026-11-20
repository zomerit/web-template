import { InputText } from '../input-text/InputText'
import { Search } from '@internal/ui/icons'
import { kitMessages } from '@internal/lib'

const s = {
  root: 'p-1.5 pb-2',
}

export function SelectSearch({
  query,
  onQueryChange,
  placeholder,
}: {
  query: string
  onQueryChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <div className={s.root}>
      <InputText
        icon={Search}
        size="sm"
        placeholder={placeholder ?? kitMessages().select.searchPlaceholder}
        value={query}
        onValueChange={onQueryChange}
        clearable
        autoFocus
      />
    </div>
  )
}
