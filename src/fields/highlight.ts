import type { NumberFieldSingleValidation, TextFieldSingleValidation } from 'payload'
import { number, text } from 'payload/shared'

// A «Подчертана фраза» is underlined only where the site finds it in its heading, letter by
// letter (`withHighlight`): one that isn't there showed no marker, and no one was told (the admin
// audit, v0.94.0). The heading is the field's sibling, named here.

export const notInHeading =
  'Фразата трябва да е част от заглавието, буква по буква, за да се подчертае.'

/** Whether `phrase` is underlined in `heading`: empty, or in it as typed. */
export const phraseInHeading = (phrase: unknown, heading: unknown) =>
  !phrase || (typeof phrase === 'string' && typeof heading === 'string' && heading.includes(phrase))

/** The validator of a «Подчертана фраза» whose heading is the sibling field `heading`. */
export const inHeading =
  (heading: string): TextFieldSingleValidation =>
  (value, options) =>
    phraseInHeading(value, (options.siblingData as Record<string, unknown>)?.[heading])
      ? text(value, options)
      : notInHeading

/** The notebook's highlight is a phrase's number: one of the phrases there are. */
export const phraseNumber: NumberFieldSingleValidation = (value, options) => {
  const phrases = (options.siblingData as { phrases?: unknown[] | null })?.phrases ?? []
  if (typeof value === 'number' && value > phrases.length)
    return phrases.length
      ? `Има ${phrases.length === 1 ? 'една фраза' : `${phrases.length} фрази`}: номерът е до ${phrases.length}.`
      : 'Първо фразите: номерът е на една от тях.'
  return number(value, options)
}
