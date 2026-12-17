// What a price is (Prices › «Етикет», the admin audit of 17.12.2026): a choice, not free text.
// The four are what the old site's prices and Figma's cards say. The site shows them in the
// language of the page (`course.priceLabel.*`, lowercase as on Figma's cards), the admin by the
// names here.

export const priceLabelValues = ['base', 'promotion', 'voucherValue', 'wholeCourse'] as const
export type PriceLabel = (typeof priceLabelValues)[number]

export const priceLabelNames: Record<PriceLabel, string> = {
  base: 'Базова цена',
  promotion: 'Промоция',
  voucherValue: 'Стойност на ваучера',
  wholeCourse: 'За целия курс',
}

export const priceLabelOptions = priceLabelValues.map((value) => ({
  value,
  label: priceLabelNames[value],
}))

export const isPriceLabel = (value: unknown): value is PriceLabel =>
  typeof value === 'string' && (priceLabelValues as readonly string[]).includes(value)

/**
 * The choice an old text names («базова цена», «Промоция», «стойност на ваучера» …): the old
 * site's prices, the scraper's fixtures and the texts stored before the select.
 */
export function priceLabelOf(text: string | null | undefined): PriceLabel | undefined {
  const value = text?.trim().toLocaleLowerCase('bg')
  if (!value) return undefined
  if (/промоци/.test(value)) return 'promotion'
  if (/базова\s+цена/.test(value)) return 'base'
  if (/стойност\s+на\s+ваучер/.test(value)) return 'voucherValue'
  if (/за\s+целия\s+курс/.test(value)) return 'wholeCourse'
  return undefined
}
