import { Select as BaseSelect } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '#/lib/utils'

export interface SelectOption {
  value: string
  label: string
}

interface ThemedSelectProps {
  value: string
  onValueChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  ariaLabel?: string
  id?: string
  className?: string
}

export function ThemedSelect({
  value,
  onValueChange,
  options,
  placeholder = 'Pilih...',
  ariaLabel,
  id,
  className,
}: ThemedSelectProps) {
  const selectedLabel =
    options.find((opt) => opt.value === value)?.label ?? placeholder

  return (
    <BaseSelect.Root
      value={value}
      onValueChange={(nextValue) => {
        if (typeof nextValue === 'string') {
          onValueChange(nextValue)
        }
      }}
    >
      <BaseSelect.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          'inline-flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground transition-[border-color,background-color] duration-150 hover:bg-muted/40 cursor-pointer',
          className,
        )}
      >
        <BaseSelect.Value className="truncate text-left">
          {selectedLabel}
        </BaseSelect.Value>
        <BaseSelect.Icon className="shrink-0 text-muted-foreground">
          <ChevronDown className="h-4 w-4" />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>

      <BaseSelect.Portal>
        <BaseSelect.Positioner sideOffset={6} align="start" className="z-50">
          <BaseSelect.Popup className="min-w-[var(--anchor-width)] max-h-64 overflow-y-auto rounded-xl border border-border bg-card p-1 text-card-foreground shadow-lg transition-[transform,opacity] duration-150 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0">
            <BaseSelect.List className="space-y-0.5">
              {options.map((opt) => (
                <BaseSelect.Item
                  key={opt.value}
                  value={opt.value}
                  className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-foreground outline-none cursor-pointer data-[highlighted]:bg-muted data-[selected]:bg-primary/10 data-[selected]:font-semibold data-[selected]:text-primary"
                >
                  <BaseSelect.ItemText>{opt.label}</BaseSelect.ItemText>
                  <BaseSelect.ItemIndicator>
                    <Check className="h-4 w-4 text-primary" />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
