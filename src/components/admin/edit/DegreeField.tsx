'use client'

import { SelectField, useField, useFormFields } from '@payloadcms/ui'
import type { SelectFieldClientComponent } from 'payload'
import { useEffect, useMemo } from 'react'
import { useProfessionDegrees } from './use-profession-degrees'

// «Степен» of a profession's course (Trello #27): only the degrees the chosen profession has,
// picked by itself when it has one. Without a profession every degree is offered.

export const DegreeField: SelectFieldClientComponent = (props) => {
  const { path, field } = props
  const professionValue = useFormFields(([fields]) => fields.profession?.value)
  const rows = useProfessionDegrees(professionValue)
  const { value, setValue } = useField<string>({ path })

  const options = useMemo(() => {
    if (!rows) return field.options
    const have = new Set(rows.map((row) => row.degree))
    return field.options.filter((option) =>
      have.has(typeof option === 'string' ? option : option.value),
    )
  }, [field.options, rows])

  useEffect(() => {
    if (rows?.length === 1 && rows[0].degree && value !== rows[0].degree) setValue(rows[0].degree)
  }, [rows, value, setValue])

  return <SelectField {...props} field={{ ...field, options }} />
}
