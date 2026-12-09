import * as React from 'react'
import { Popover as BasePopover } from '@base-ui/react/popover'
import { Clock } from 'lucide-react'
import { cn } from '#/lib/utils'

interface ThemedTimePickerProps {
  id?: string
  value: string
  onChange: (value: string) => void
  ariaLabel?: string
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINUTES = Array.from({ length: 12 }, (_, i) =>
  String(i * 5).padStart(2, '0'),
)

export function ThemedTimePicker({
  id,
  value,
  onChange,
  ariaLabel,
}: ThemedTimePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [rawHour = '10', rawMinute = '00'] = (value || '10:00').split(':')
  const hour = HOURS.includes(rawHour) ? rawHour : '10'
  const minute = rawMinute.padStart(2, '0')

  const minuteOptions = React.useMemo(() => {
    if (MINUTES.includes(minute)) return MINUTES
    return [...MINUTES, minute].sort()
  }, [minute])

  return (
    <BasePopover.Root open={open} onOpenChange={setOpen}>
      <BasePopover.Trigger
        id={id}
        aria-label={ariaLabel}
        className="inline-flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground tabular-nums transition-[border-color,background-color] duration-150 hover:bg-muted/40 cursor-pointer"
      >
        <span>{`${hour}:${minute}`}</span>
        <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
      </BasePopover.Trigger>

      <BasePopover.Portal>
        <BasePopover.Positioner sideOffset={6} align="start" className="z-50">
          <BasePopover.Popup className="rounded-xl border border-border bg-card p-2 text-card-foreground shadow-lg transition-[transform,opacity] duration-150 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0">
            <div className="grid grid-cols-2 gap-1.5 w-40">
              <div className="space-y-1">
                <p className="px-2 py-1 text-center text-xs font-medium text-muted-foreground">
                  Jam
                </p>
                <div className="max-h-48 overflow-y-auto no-scrollbar space-y-0.5">
                  {HOURS.map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => onChange(`${h}:${minute}`)}
                      className={cn(
                        'w-full rounded-lg py-1.5 text-center text-sm font-medium tabular-nums transition-[background-color,color] duration-150 cursor-pointer',
                        h === hour
                          ? 'bg-primary text-primary-foreground'
                          : 'text-foreground hover:bg-muted',
                      )}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1 border-l border-border pl-1.5">
                <p className="px-2 py-1 text-center text-xs font-medium text-muted-foreground">
                  Menit
                </p>
                <div className="max-h-48 overflow-y-auto no-scrollbar space-y-0.5">
                  {minuteOptions.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        onChange(`${hour}:${m}`)
                        setOpen(false)
                      }}
                      className={cn(
                        'w-full rounded-lg py-1.5 text-center text-sm font-medium tabular-nums transition-[background-color,color] duration-150 cursor-pointer',
                        m === minute
                          ? 'bg-primary text-primary-foreground'
                          : 'text-foreground hover:bg-muted',
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}

