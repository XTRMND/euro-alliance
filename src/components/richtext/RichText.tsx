import {
  type JSXConverter,
  type JSXConverterArgs,
  type JSXConvertersFunction,
  RichText as PayloadRichText,
} from '@payloadcms/richtext-lexical/react'
import type { ComponentProps } from 'react'
import { safeHref } from '@/lib/link-schemes'

// Payload's rich text, with every link checked as it's drawn (security audit, Lows): a link the
// editor stored before its address was checked (src/lib/link-schemes.ts) is drawn as its text.
// Every page draws rich text through this one (eslint.config.mjs).

type Props = ComponentProps<typeof PayloadRichText>
// A link's converter and an autolink's take different nodes with the same `fields`.
/* eslint-disable @typescript-eslint/no-explicit-any */
type LinkConverter = JSXConverter<any> | undefined
type LinkArgs = JSXConverterArgs<any>
/* eslint-enable @typescript-eslint/no-explicit-any */

function guarded<T extends LinkConverter>(converter: T): T {
  function guardedLink(args: LinkArgs) {
    const fields = args.node.fields as { linkType?: string; url?: string } | undefined
    if (fields?.linkType === 'internal' || safeHref(fields?.url)) {
      return typeof converter === 'function' ? converter(args) : converter
    }
    return <>{args.nodesToJSX({ nodes: args.node.children })}</>
  }
  return guardedLink as T
}

export function RichText({ converters, ...props }: Props) {
  const withSafeLinks: JSXConvertersFunction = ({ defaultConverters }) => {
    const base =
      typeof converters === 'function'
        ? converters({ defaultConverters })
        : { ...defaultConverters, ...converters }
    return { ...base, link: guarded(base.link), autolink: guarded(base.autolink) }
  }
  return <PayloadRichText {...props} converters={withSafeLinks} />
}
