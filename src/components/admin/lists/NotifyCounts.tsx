import Link from 'next/link'
import type { ListViewServerProps } from 'payload'

// Over the «Чакащи известие» list (Trello #55): how many addresses wait for each course and
// programme, each a link to the list filtered to it. Staff only: the list's own access applies
// to this read (`overrideAccess: false`).

export async function NotifyCounts({ payload, user }: ListViewServerProps) {
  const { docs } = await payload.find({
    collection: 'notify-requests',
    where: { status: { equals: 'waiting' } },
    depth: 1,
    pagination: false,
    select: { course: true, program: true },
    overrideAccess: false,
    user,
  })
  const counts = new Map<string, { label: string; href: string; count: number }>()
  const admin = payload.config.routes.admin
  for (const doc of docs) {
    const course = typeof doc.course === 'object' ? doc.course : null
    const program = typeof doc.program === 'object' ? doc.program : null
    const target = course
      ? { key: `course:${course.id}`, label: course.title, field: 'course', id: course.id }
      : program
        ? { key: `program:${program.id}`, label: program.title, field: 'program', id: program.id }
        : null
    if (!target) continue
    const entry = counts.get(target.key) ?? {
      label: target.label,
      href: `${admin}/collections/notify-requests?where[${target.field}][equals]=${target.id}`,
      count: 0,
    }
    entry.count += 1
    counts.set(target.key, entry)
  }
  if (counts.size === 0) return null
  return (
    <ul
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '8px 20px',
        margin: '0 0 16px',
        padding: 0,
        listStyle: 'none',
      }}
    >
      {[...counts.values()]
        .sort((a, b) => b.count - a.count)
        .map((entry) => (
          <li key={entry.href}>
            <Link href={entry.href}>{entry.label}</Link>: {entry.count}
          </li>
        ))}
    </ul>
  )
}
