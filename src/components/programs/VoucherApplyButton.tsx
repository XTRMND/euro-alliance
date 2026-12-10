'use client'

import { Button, type ButtonVariant } from '@/components/ui/Button'
import { track } from '@/lib/analytics'

/**
 * A button that reports `voucher_apply_click` (docs/measurement.md): into the voucher inquiry
 * (`wizard`), or to the Employment Agency's site in a new tab (`agency`: the voucher island's).
 */
export function VoucherApplyButton({
  href,
  label,
  variant = 'primary',
  destination = 'wizard',
  className,
}: {
  href: string
  label: string
  variant?: ButtonVariant
  destination?: 'wizard' | 'agency'
  className?: string
}) {
  return (
    <Button
      href={href}
      variant={variant}
      className={className}
      {...(destination === 'agency' ? { target: '_blank', rel: 'noopener' } : {})}
      onClick={() => track('voucher_apply_click', { destination })}
    >
      {label}
    </Button>
  )
}
