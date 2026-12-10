// The stickers a History milestone can carry (About › История, Trello #45), with their names in
// the admin. The images are in src/components/about/history-stickers.ts.

export const historyStickerOptions = [
  { value: 'key', label: 'Ключ' },
  { value: 'diploma', label: 'Диплома' },
  { value: 'medal', label: 'Медал' },
  { value: 'seedling', label: 'Растение' },
  { value: 'pennant', label: 'Флагче' },
] as const

export type HistorySticker = (typeof historyStickerOptions)[number]['value']

export const isHistorySticker = (value: unknown): value is HistorySticker =>
  historyStickerOptions.some((option) => option.value === value)
