import { cloneElement, isValidElement, useId, useState } from 'react'
import type { ReactNode, ComponentProps } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export const cn = (...values: Parameters<typeof clsx>) => twMerge(clsx(values))
const styles = cva('button', { variants: {
  variant: { default: 'button-primary', outline: 'button-outline', ghost: 'button-ghost', danger: 'button-danger' },
  size: { default: '', sm: 'button-sm', icon: 'button-icon' },
}, defaultVariants: { variant: 'default', size: 'default' } })

export function Button({ variant, size, className, asChild, ...props }: ComponentProps<'button'> & {
  variant?: 'default' | 'outline' | 'ghost' | 'danger'; size?: 'default' | 'sm' | 'icon'; asChild?: boolean
}) {
  const Component = asChild ? Slot : 'button'
  return <Component type="button" className={cn(styles({ variant, size }), className)} {...props} />
}

export function Dialog({ title, description, icon: Icon, lang, closeLabel = '닫기', onClose, onCloseAutoFocus, children }: {
  title: string; description?: string; icon?: LucideIcon; onClose: () => void
  lang?: string; closeLabel?: string; onCloseAutoFocus?: (event: Event) => void; children: ReactNode
}) {
  const descriptionId = useId()
  return <DialogPrimitive.Root open onOpenChange={open => { if (!open) onClose() }}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="dialog-overlay" />
      <DialogPrimitive.Content lang={lang} className="dialog-content" aria-describedby={description ? descriptionId : undefined} onCloseAutoFocus={onCloseAutoFocus}>
        <header className="dialog-header">
          {Icon && <span className="dialog-header-icon"><Icon size={22} aria-hidden="true"/></span>}
          <div className="dialog-heading">
            <DialogPrimitive.Title className="dialog-title">{title}</DialogPrimitive.Title>
            {description && <DialogPrimitive.Description id={descriptionId} className="dialog-description">{description}</DialogPrimitive.Description>}
          </div>
          <DialogPrimitive.Close asChild><Button variant="ghost" size="icon" className="dialog-close" aria-label={closeLabel}><X size={19} aria-hidden="true"/></Button></DialogPrimitive.Close>
        </header>
        <div className="dialog-body">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{
    isValidElement<{ 'aria-label'?: string }>(children)
      ? cloneElement(children, { 'aria-label': children.props['aria-label'] ?? label })
      : children
  }</label>
}

const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'))
const minutes = ['00', '10', '20', '30', '40', '50']

export function TimeField({ label, name, initial = '', required = false, autoFocus = false }: {
  label: string; name: string; initial?: string; required?: boolean; autoFocus?: boolean
}) {
  const [initialHour = '', initialMinute = '00'] = initial.split(':')
  const [hour, setHour] = useState(initialHour)
  const [minute, setMinute] = useState(initialMinute)
  const legacyMinute = hour === initialHour && minute === initialMinute && !minutes.includes(initialMinute)

  return <div className="field" role="group" aria-label={label}>
    <span>{label}</span>
    <div className="time-field">
      <select aria-label={label + ' 시'} value={hour} required={required} autoFocus={autoFocus} onChange={event => {
        setHour(event.target.value)
        if (!minutes.includes(minute)) setMinute('00')
      }}>
        <option value="">시</option>
        {hours.map(option => <option key={option} value={option}>{option}시</option>)}
      </select>
      <select aria-label={label + ' 분'} value={minute} disabled={!hour} onChange={event => setMinute(event.target.value)}>
        {legacyMinute && <option value={initialMinute}>{initialMinute}분 (기존)</option>}
        {minutes.map(option => <option key={option} value={option}>{option === '00' ? '분' : option + '분'}</option>)}
      </select>
    </div>
    <input type="hidden" name={name} value={hour ? hour + ':' + minute : ''}/>
  </div>
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={cn('card', className)}>{children}</section>
}
