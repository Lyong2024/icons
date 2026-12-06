import Dexie from 'dexie'

interface CachedCollection {
  id: string
  data: unknown
}

const db = new Dexie('icones')

db.version(1).stores({
  collections: 'id, data',
})

// Iconify JSON is not a valid key, so the upgrade drops the `data` index.
db.version(2).stores({
  collections: 'id',
})

const collections = db.table<CachedCollection, string>('collections')

export async function loadCollection(id: string) {
  return await collections.where({ id }).first()
}

export async function saveCollection(id: string, data: unknown) {
  return await collections.put({ id, data })
}

export default db
