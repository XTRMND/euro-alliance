import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, expect, it } from 'vitest'

// «Изпити и сертификати»: the third kind, «Изпит за валидиране» (v0.84.0), in the record and in
// its version, which have an enum each. An obviously fake exam that this file removes again.

let payload: Payload
let id: number | undefined

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  if (id) await payload.delete({ collection: 'certificates', id })
  await payload.destroy()
})

it('saves and reads back an exam that validates knowledge', async () => {
  const exam = await payload.create({
    collection: 'certificates',
    locale: 'bg',
    data: { name: 'Test exam A', kind: 'validation', _status: 'published' },
  })
  id = exam.id

  expect((await payload.findByID({ collection: 'certificates', id })).kind).toBe('validation')
  const { docs } = await payload.findVersions({
    collection: 'certificates',
    where: { parent: { equals: id } },
  })
  expect(docs.map(({ version }) => version.kind)).toEqual(['validation'])
})
