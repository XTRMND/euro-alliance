import { Button } from '@/components/ui/Button'
import { getProgram } from '@/lib/cms'
import { externalUrl, hrefOf } from '@/lib/destinations'
import type { Program } from '@/payload-types'
import { VoucherApplyButton } from './VoucherApplyButton'
import { VoucherWindow } from './VoucherWindow'

// The voucher island, «Как да кандидатствате за безплатен ваучер» (909:1519): a «Стъпки» section
// with the window layout, drawn by VoucherWindow. A programme's page shows its own section
// (StepsWindow). Wherever else the site shows the island (under a listing filtered to «С ваучер»,
// Trello #65) it is the one of «Обучение с ваучери», read from that page: one text, edited there.

type StepsSection = Extract<NonNullable<Program['sections']>[number], { blockType: 'steps' }>

/** A «Стъпки» section as the window: its callout is the warning and the button. */
export function StepsWindow({
  section,
  id,
  inset,
}: {
  section: StepsSection
  id: string
  /** Inside a section that already has the page's margins. */
  inset?: boolean
}) {
  const cta = section.callout?.cta
  const url = externalUrl(cta?.url)
  const href = hrefOf(cta?.destination)
  return (
    <VoucherWindow
      id={id}
      anchor={section.anchor}
      inset={inset}
      heading={section.heading}
      highlight={section.highlight}
      lead={section.lead}
      warning={{ title: section.callout?.heading, text: section.callout?.text }}
      steps={(section.items ?? []).map((item) => ({ title: item.title ?? '', text: item.text }))}
      note={section.note}
      address={url ? url.hostname.replace(/^www\./, '') : undefined}
      action={
        !cta?.label ? undefined : url ? (
          <VoucherApplyButton href={url.href} label={cta.label} destination="agency" />
        ) : cta.destination === 'voucherInquiry' && href ? (
          <VoucherApplyButton href={href} label={cta.label} />
        ) : href ? (
          <Button href={href}>{cta.label}</Button>
        ) : undefined
      }
    />
  )
}

/**
 * The island of «Обучение с ваучери», for a place that isn't a programme's page; nothing when
 * that page isn't published or has no such section.
 */
export async function VoucherIsland({ id, inset }: { id: string; inset?: boolean }) {
  const program = await getProgram('vouchers')
  const section = (program?.type === 'vouchers' ? (program.sections ?? []) : []).find(
    (candidate): candidate is StepsSection =>
      candidate.blockType === 'steps' && candidate.layout === 'window',
  )
  if (!section) return null
  // Its anchor belongs to the vouchers page.
  return <StepsWindow section={{ ...section, anchor: null }} id={id} inset={inset} />
}
