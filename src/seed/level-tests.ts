// The centre's free entry-level tests for adults (Trello #81, EA 22.12.2026): Google Forms, 100
// questions each; the levels are the forms' (English A1–B2 in its description, German A1–B1 in
// its title). The base seed gives English its test, the staging seed German; the migration
// 20261222_101530_level_test has its own copy for databases that exist.

export const levelTests = {
  english: {
    formUrl:
      'https://docs.google.com/forms/d/e/1FAIpQLSdjr8jh3fOaSHwir-n7qpHxBfs0IuMABFXQpI6t9YdeIQ5gmA/viewform',
    levelFrom: 'A1',
    levelTo: 'B2',
    questions: 100,
  },
  german: {
    formUrl:
      'https://docs.google.com/forms/d/e/1FAIpQLSf-PT4vLonK8tE3bs7oaOANdAHPDKqLYowrTZWkwD0YRsbB4A/viewform',
    levelFrom: 'A1',
    levelTo: 'B1',
    questions: 100,
  },
} as const

/** A language programme's test, for adults only. */
export const levelTestFor = (language: string, audience: string) =>
  audience === 'adults' ? levelTests[language as keyof typeof levelTests] : undefined
