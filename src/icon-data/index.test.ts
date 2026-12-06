import type { IconifyMetaDataCollection } from '.'
import { join } from 'pathe'
import { beforeAll, describe, expect, it } from 'vitest'
import { dir, locate, lookupCollection, lookupCollections } from '.'

describe('locate', () => {
  it('mdi resolves the json collection', () => {
    const received = locate('mdi') as string
    const expected = join(dir, 'json', 'mdi.json')
    expect(received).toBe(expected)
  })
})

describe('lookupCollection and lookupCollections', () => {
  let collections: IconifyMetaDataCollection | undefined

  beforeAll(() => {
    return lookupCollections().then((c) => {
      collections = c
      return c
    })
  })

  it('lookupCollections has data', () => {
    expect(Object.keys(collections ?? {}).length).toBeGreaterThan(0)
  })

  it('mdi collection has prefix mdi', async () => {
    const collection = await lookupCollection('mdi')
    expect(collection.prefix).toBe('mdi')
  })

  it('websymbol collection has prefix websymbol', async () => {
    const collection = await lookupCollection('websymbol')
    expect(collection.prefix).toBe('websymbol')
  })

  it('fa collection has prefix fa', async () => {
    const collection = await lookupCollection('fa')
    expect(collection.prefix).toBe('fa')
  })
})
