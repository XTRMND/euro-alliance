import type { FieldHook, Validate } from 'payload'
import { text, textarea } from 'payload/shared'
import { type CourseFields, courseRules, courseTidy, tidy } from '@/lib/course-rules'

// A course field's own check (src/lib/course-rules.ts), after its length and characters
// (src/fields/text-limits.ts, which calls a field's own `validate` in place of Payload's, so this
// one ends with Payload's: `required`, `maxLength`). The value is tidied first: spaces at the
// ends and doubled go, and a level's Cyrillic «А1» and «A1 - B1» become «A1» and «A1–B1».

export function courseRule(name: string, type: 'text' | 'textarea' = 'text') {
  const rule = courseRules[name]
  if (!rule) throw new Error(`No course rule for «${name}»`)
  const tidyOne = courseTidy[name] ?? tidy
  const fallback = (type === 'text' ? text : textarea) as Validate
  const validate: Validate = (value, options) => {
    if (typeof value === 'string' && value) {
      const checked = rule(value, (options.siblingData ?? {}) as CourseFields)
      if (checked !== true) return checked
    }
    return fallback(value, options)
  }
  const beforeValidate: FieldHook = ({ value }) =>
    typeof value === 'string' ? tidyOne(value) : value
  return { validate, hooks: { beforeValidate: [beforeValidate] } }
}
