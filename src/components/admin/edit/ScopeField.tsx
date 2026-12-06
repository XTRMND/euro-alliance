'use client'

import { FieldError, useField } from '@payloadcms/ui'
import type { SelectFieldClientComponent } from 'payload'
import { RadioCard } from '@/components/ui/RadioCard'
import { scopeDocuments, scopeOptions, type CourseScope } from '@/lib/professions'
import styles from './profession.module.css'

// «Цяла професия» / «Част от професията» as two big radio cards (Trello #27, the Radio card
// 98:270). Choosing one fills in «Документ» while it's empty or still the other scope's default;
// a document the editor typed stays (the farmers' 150 h course is a part, with its own wording).

export const ScopeField: SelectFieldClientComponent = ({ path, field }) => {
  const { value, setValue, showError, errorMessage } = useField<string>({ path })
  const document = useField<string>({ path: 'document' })

  const choose = (scope: CourseScope) => {
    setValue(scope)
    const current = (document.value ?? '').trim()
    if (!current || Object.values(scopeDocuments).includes(current)) {
      document.setValue(scopeDocuments[scope])
    }
  }

  return (
    <fieldset className={styles.scope}>
      <legend className={styles.legend}>{String(field.label ?? 'Обхват')}</legend>
      <FieldError path={path} showError={showError} message={errorMessage} />
      <div className={styles.cards}>
        {scopeOptions.map((option) => (
          <RadioCard
            key={option.value}
            name={path}
            value={option.value}
            checked={value === option.value}
            onChange={() => choose(option.value)}
            label={
              <span className={styles.cardText}>
                <span>{option.label}</span>
                <span className={styles.cardHint}>{option.description}</span>
              </span>
            }
          />
        ))}
      </div>
      <p className={styles.hint}>
        Изборът попълва «Документ» в «Какво получавате»; после може да се промени.
      </p>
    </fieldset>
  )
}
