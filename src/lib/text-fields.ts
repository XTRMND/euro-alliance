import type { Field } from 'payload'

// The text fields of a form, however deep (groups, rows, tabs, collapsibles, lists, blocks), with
// the path of their values in a document: `hero.title`, `sections.faq.items.question` (a list
// adds nothing to the path, a block its slug). Used by src/fields/text-limits.ts and its report.

export type TextField = Extract<Field, { type: 'text' | 'textarea' | 'email' | 'richText' }>

const isText = (field: Field): field is TextField =>
  field.type === 'text' ||
  field.type === 'textarea' ||
  field.type === 'email' ||
  field.type === 'richText'

const join = (path: string, name: string) => (path ? `${path}.${name}` : name)

/** Every text field with its path. */
export function textFields(fields: Field[], path = ''): { field: TextField; path: string }[] {
  return fields.flatMap((field) => {
    if (isText(field)) return [{ field, path: join(path, field.name) }]
    switch (field.type) {
      case 'group':
        return textFields(
          field.fields,
          'name' in field && field.name ? join(path, field.name) : path,
        )
      case 'row':
      case 'collapsible':
        return textFields(field.fields, path)
      case 'tabs':
        return field.tabs.flatMap((tab) =>
          textFields(tab.fields, 'name' in tab && tab.name ? join(path, tab.name) : path),
        )
      case 'array':
        return textFields(field.fields, join(path, field.name))
      case 'blocks':
        return (field.blocks ?? []).flatMap((block) =>
          textFields(block.fields, join(join(path, field.name), block.slug)),
        )
      default:
        return []
    }
  })
}

type Data = Record<string, unknown>
const asData = (value: unknown): Data | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Data) : null

/** Every stored value of the text fields in a document, with its field and path. */
export function textValues(
  fields: Field[],
  doc: unknown,
  path = '',
): { field: TextField; path: string; value: unknown }[] {
  const data = asData(doc)
  if (!data) return []
  return fields.flatMap((field) => {
    if (isText(field)) return [{ field, path: join(path, field.name), value: data[field.name] }]
    switch (field.type) {
      case 'group':
        return 'name' in field && field.name
          ? textValues(field.fields, data[field.name], join(path, field.name))
          : textValues(field.fields, data, path)
      case 'row':
      case 'collapsible':
        return textValues(field.fields, data, path)
      case 'tabs':
        return field.tabs.flatMap((tab) =>
          'name' in tab && tab.name
            ? textValues(tab.fields, data[tab.name], join(path, tab.name))
            : textValues(tab.fields, data, path),
        )
      case 'array': {
        const rows = data[field.name]
        return Array.isArray(rows)
          ? rows.flatMap((row) => textValues(field.fields, row, join(path, field.name)))
          : []
      }
      case 'blocks': {
        const rows = data[field.name]
        if (!Array.isArray(rows)) return []
        return rows.flatMap((row) => {
          const block = (field.blocks ?? []).find((b) => b.slug === asData(row)?.blockType)
          return block
            ? textValues(block.fields, row, join(join(path, field.name), block.slug))
            : []
        })
      }
      default:
        return []
    }
  })
}

/** The text of a rich-text (Lexical) value: its text nodes, one per line. */
export function richTextNodes(value: unknown): string[] {
  const out: string[] = []
  const visit = (node: unknown) => {
    const data = asData(node)
    if (!data) return
    if (data.type === 'text' && typeof data.text === 'string') out.push(data.text)
    if (Array.isArray(data.children)) data.children.forEach(visit)
    if (data.root) visit(data.root)
    // A block inside the text (a table, figures) keeps its own fields.
    const fields = asData(data.fields)
    if (fields)
      for (const value of Object.values(fields)) {
        if (typeof value === 'string') out.push(value)
        else if (Array.isArray(value))
          value.forEach((row) =>
            Object.values(asData(row) ?? {}).forEach(
              (cell) => typeof cell === 'string' && out.push(cell),
            ),
          )
      }
  }
  visit(value)
  return out
}
