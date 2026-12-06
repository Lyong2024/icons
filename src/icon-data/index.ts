/**
 * This file is part of the iconify.design libraries.
 *
 * (c) Vjacheslav Trushkin <cyberalien@gmail.com>
 *
 * @license MIT
 *
 * For the full copyright and license information, please view the license.txt
 * file that is available in this file's directory.
 */
import type { IconifyInfo, IconifyJSON } from '@iconify/types'
import type { PathLike } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'pathe'

/** Upstream @iconify/json snapshot copied into json/. Not the version of this app. */
export const iconSetsSnapshot = '2.2.565'

export interface IconifyMetaDataCollection {
  [prefix: string]: IconifyInfo
}

const moduleDir = dirname(fileURLToPath(import.meta.url))

/** App root. This module lives at src/icon-data/index.ts. */
export const dir = join(moduleDir, '../..')

export function locate(name: string): PathLike {
  return join(dir, 'json', `${name}.json`)
}

export async function loadCollection(path: PathLike): Promise<IconifyJSON> {
  return JSON.parse(await readFile(path, 'utf8'))
}

export async function lookupCollection(name: string): Promise<IconifyJSON> {
  return await loadCollection(locate(name))
}

export async function lookupCollections(): Promise<IconifyMetaDataCollection> {
  return JSON.parse(await readFile(join(dir, 'collections.json'), 'utf8'))
}
