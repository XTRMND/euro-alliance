import { type FeatureProviderServer, LinkFeature } from '@payloadcms/richtext-lexical'
import type { TextFieldSingleValidation } from 'payload'
import { hrefError, safeHref } from '@/lib/link-schemes'

// The text editor's link dialog opens with an empty address (the user, 25.11.2026). Payload
// writes «https://» into it, and an address from «Файлове» pasted after that became
// «https:///api/files/…», a broken link. The field now says what goes in it instead, and takes
// only a web page, an e-mail, a phone number, a page of the site or a place on the page
// (security audit, Lows; src/lib/link-schemes.ts).
export const editorLink = LinkFeature({
  fields: ({ defaultFields }) =>
    defaultFields.map((field) => {
      if (!('name' in field) || field.name !== 'url' || field.type !== 'text') return field
      const own = field.validate as TextFieldSingleValidation | undefined
      const validate: TextFieldSingleValidation = (value, options) => {
        if (
          options.siblingData &&
          (options.siblingData as { linkType?: string }).linkType === 'internal'
        )
          return own ? own(value, options) : true
        if (value && !safeHref(value)) return hrefError
        return own ? own(value, options) : true
      }
      return {
        ...field,
        defaultValue: '',
        validate,
        admin: { ...field.admin, placeholder: 'https://… или адрес от «Файлове»' },
      } as typeof field
    }),
})

type Features = FeatureProviderServer<any, any, any>[] // eslint-disable-line @typescript-eslint/no-explicit-any

/** Payload's features with this link in place of its own. */
export function withEditorLink(defaultFeatures: Features): Features {
  return [...defaultFeatures.filter((feature) => feature.key !== 'link'), editorLink]
}
