import * as React from 'react'
import { Popover as BasePopover } from '@base-ui/react/popover'
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '#/lib/utils'

interface DateRangePickerProps {
  startDate: string
  endDate: string
  onChange: (range: { startDate: string; endDate: string }) => void
}

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

const DAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

function toYmd(year: number, monthZeroBased: number, day: number): string {
  return `${year}-${String(monthZeroBased + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function formatShortId(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number)
  if (!y || !m || !d) return ymd
  return `${d} ${MONTHS_ID[m - 1].slice(0, 3)} ${y}`
}

export function ThemedDateRangePicker({
  startDate,
  endDate,
  onChange,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false)
  const initialDate = startDate ? new Date(`${startDate}T00:00:00`) : new Date()
  const [viewYear, setViewYear] = React.useState(initialDate.getFullYear())
  const [viewMonth, setViewMonth] = React.useState(initialDate.getMonth())
  const [pendingStart, setPendingStart] = React.useState<string | null>(null)

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1)
  const mondayOffset = (firstDayOfMonth.getDay() + 6) % 7
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()

  function handleDayClick(ymd: string) {
    if (!pendingStart) {
      setPendingStart(ymd)
      onChange({ startDate: ymd, endDate: ymd })
      return
    }

    if (ymd < pendingStart) {
      onChange({ startDate: ymd, endDate: pendingStart })
    } else {
      onChange({ startDate: pendingStart, endDate: ymd })
    }
    setPendingStart(null)
    setOpen(false)
  }

  const activeStart = pendingStart ?? startDate
  const activeEnd = pendingStart ?? endDate

  return (
    <BasePopover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setPendingStart(null)
      }}
    >
      <BasePopover.Trigger className="inline-flex h-10 w-full sm:w-auto items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground tabular-nums transition-[border-color,background-color] duration-150 hover:bg-muted/40 cursor-pointer">
        <span className="truncate">
          {startDate === endDate
            ? formatShortId(startDate)
            : `${formatShortId(startDate)} - ${formatShortId(endDate)}`}
        </span>
        <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
      </BasePopover.Trigger>

      <BasePopover.Portal>
        <BasePopover.Positioner sideOffset={6} align="start" className="z-50">
          <BasePopover.Popup className="w-72 rounded-xl border border-border bg-card p-3 text-card-foreground shadow-lg transition-[transform,opacity] duration-150 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0">
            <div className="flex items-center justify-between pb-2">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                onClick={prevMonth}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-foreground hover:bg-muted cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-sm font-semibold text-foreground">
                {MONTHS_ID[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                onClick={nextMonth}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-foreground hover:bg-muted cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 pb-1 text-center text-xs text-muted-foreground">
              {DAYS_ID.map((d) => (
                <span key={d} className="py-1 font-medium">
                  {d}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: mondayOffset }).map((_, i) => (
                <span key={`empty-${i}`} />
              ))}

              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1
                const ymd = toYmd(viewYear, viewMonth, day)
                const isEdge = ymd === activeStart || ymd === activeEnd
                const inRange =
                  activeStart &&
                  activeEnd &&
                  ymd > activeStart &&
                  ymd < activeEnd

                return (
                  <button
                    key={ymd}
                    type="button"
                    onClick={() => handleDayClick(ymd)}
                    className={cn(
                      'flex h-8 w-full items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-[background-color,color] duration-150 cursor-pointer',
                      isEdge
                        ? 'bg-primary text-primary-foreground'
                        : inRange
                          ? 'bg-primary/15 text-primary'
                          : 'text-foreground hover:bg-muted',
                    )}
                  >
                    {day}
                  </button>
                )
              })}
            </div>

            <p className="pt-2 text-center text-xs text-muted-foreground">
              {pendingStart
                ? 'Pilih tanggal akhir rentang'
                : 'Klik tanggal awal lalu tanggal akhir'}
            </p>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}

