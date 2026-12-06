import { describe, expect, it } from 'vitest'
import { ICON_SIZE_DEFAULT, ICON_SIZE_STOPS, parseIconSize, snapIconSize, stepIconSize } from '../src/utils/icon-size'

describe('icon size', () => {
  it('migrates the old small/large/list values onto a gear', () => {
    expect(parseIconSize('text-2xl')).toBe(32)
    expect(parseIconSize('text-3xl')).toBe(32)
    expect(parseIconSize('text-4xl')).toBe(40)
    expect(parseIconSize('2xl')).toBe(ICON_SIZE_DEFAULT)
  })

  it('snaps a px value to the nearest gear', () => {
    expect(parseIconSize('64')).toBe(64)
    expect(parseIconSize('4')).toBe(ICON_SIZE_STOPS[0])
    expect(parseIconSize('999')).toBe(ICON_SIZE_STOPS[ICON_SIZE_STOPS.length - 1])
    expect(parseIconSize('')).toBe(ICON_SIZE_DEFAULT)
    expect(snapIconSize(36)).toBe(40)
  })

  it('steps between gears and stops at the ends', () => {
    expect(stepIconSize(32, 1)).toBe(40)
    expect(stepIconSize(40, -1)).toBe(32)
    expect(stepIconSize(32, -1)).toBe(32)
    expect(stepIconSize(80, 1)).toBe(80)
  })
})
