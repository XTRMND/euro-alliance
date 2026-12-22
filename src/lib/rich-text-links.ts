// A copy of a rich text (Payload's Lexical JSON) whose links to one address lead to another: on
// an adults' language page with the free test's ticket, the FAQ's «безплатния входен тест» goes
// to the ticket (#vhoden-test) rather than the wizard (Trello #81). The stored text is untouched,
// so the link leads to the wizard again wherever the ticket isn't.

type Node = Record<string, unknown>

const isNode = (value: unknown): value is Node =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function retargetLinks<T>(data: T, from: string, to: string): T {
  const visit = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(visit)
    if (!isNode(value)) return value
    const next: Node = { ...value }
    if (Array.isArray(value.children)) next.children = value.children.map(visit)
    if (isNode(value.root)) next.root = visit(value.root)
    const fields = value.fields
    if (
      (value.type === 'link' || value.type === 'autolink') &&
      isNode(fields) &&
      fields.linkType !== 'internal' &&
      fields.url === from
    )
      next.fields = { ...fields, url: to, newTab: false }
    return next
  }
  return visit(data) as T
}
