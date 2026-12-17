import config from '@payload-config'
import { getPayload, type Payload, ValidationError } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// The text limits (Trello #29) hold when content is written, from the admin or a script: the
// fields' validators run on every create and update. Obviously fake records, removed again.

let payload: Payload
const created: number[] = []

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  for (const id of created) await payload.delete({ collection: 'courses', id })
  await payload.destroy()
})

const course = (title: string) =>
  payload.create({
    collection: 'courses',
    locale: 'bg',
    data: { title, category: 'languages', topic: 'english', _status: 'published' },
  })

const refusal = async (title: string) => {
  try {
    created.push((await course(title)).id)
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationError)
    return (error as ValidationError).data.errors.map((e) => `${e.path}: ${e.message}`)
  }
  return []
}

describe('a text field', () => {
  it('takes a title within its length and characters', async () => {
    expect(await refusal('Тестов курс „ниво“ B2–C1')).toEqual([])
  })

  it('refuses a title that is too long, or has an invisible character', async () => {
    // A course's title is two lines on its card: 60 characters since v0.89.0.
    expect(await refusal('а'.repeat(61))).toEqual(['title: До 60 знака (сега 61).'])
    expect(await refusal('Тестов​ курс')).toEqual(['title: Знакът U+200B не е позволен тук.'])
  })
})
