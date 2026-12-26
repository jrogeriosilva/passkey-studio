import * as React from 'react'
import { cn } from '../../../../lib/utils'
import { Label } from './label'

interface FieldProps extends React.HTMLAttributes<HTMLDivElement> {
  label: React.ReactNode
  htmlFor?: string
  required?: boolean
  hint?: React.ReactNode
  /** Rendered at the right edge of the label row (e.g. a copy button). */
  action?: React.ReactNode
}

/** Label + control + optional hint, with a consistent vertical rhythm. */
function Field({ label, htmlFor, required, hint, action, className, children, ...props }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-2', className)} {...props}>
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <Label htmlFor={htmlFor} required={required}>{label}</Label>
        {action}
      </div>
      {children}
      {hint && (
        <p className="max-w-[75ch] text-sm leading-relaxed text-[var(--muted-foreground)]">{hint}</p>
      )}
    </div>
  )
}

export { Field }
