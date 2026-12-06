import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyTextLater, copyWithTextarea } from '../src/utils/clipboard'

function installDocument(exec: (command: string) => boolean) {
  const area = {
    value: '',
    style: {} as CSSStyleDeclaration,
    setAttribute: vi.fn(),
    focus: vi.fn(),
    select: vi.fn(),
    setSelectionRange: vi.fn(),
    remove: vi.fn(),
  }
  vi.stubGlobal('document', {
    createElement: () => area,
    body: {
      appendChild: vi.fn(),
    },
    activeElement: area,
    execCommand: vi.fn(exec),
  })
  return area
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('copyTextLater', () => {
  it('starts the clipboard write before the text exists', async () => {
    const write = vi.fn(async () => {})
    vi.stubGlobal('navigator', {
      clipboard: { write },
    })
    vi.stubGlobal('window', { isSecureContext: true })
    vi.stubGlobal('ClipboardItem', class {
      constructor(readonly items: unknown) {}
    })
    vi.stubGlobal('Blob', class {
      constructor(readonly parts: unknown, readonly opts: unknown) {}
    })

    let resolveText: (value: string) => void = () => {}
    const pending = new Promise<string>((resolve) => {
      resolveText = resolve
    })
    const result = copyTextLater(() => pending)

    expect(write).toHaveBeenCalledOnce()
    resolveText('<svg></svg>')
    await expect(result).resolves.toBe(true)
  })

  it('copies a synchronous string without waiting on an insecure context', async () => {
    vi.stubGlobal('navigator', {})
    vi.stubGlobal('window', { isSecureContext: false })
    const area = installDocument(() => true)

    const pending = copyTextLater('<svg id="a"></svg>')
    expect(area.value).toBe('<svg id="a"></svg>')
    expect(document.execCommand).toHaveBeenCalledWith('copy')

    const ready = copyTextLater(() => '<svg id="b"></svg>')
    expect(area.value).toBe('<svg id="b"></svg>')
    expect(document.execCommand).toHaveBeenCalledTimes(2)

    await expect(pending).resolves.toBe(true)
    await expect(ready).resolves.toBe(true)
  })

  it('does not report success for a promise producer on an insecure context when execCommand returns false', async () => {
    vi.stubGlobal('navigator', {})
    vi.stubGlobal('window', { isSecureContext: false })
    installDocument(() => false)

    const pending = copyTextLater(async () => '<svg id="a"></svg>')
    expect(document.execCommand).not.toHaveBeenCalled()
    await expect(pending).resolves.toBe(false)
    expect(document.execCommand).toHaveBeenCalledWith('copy')
  })
})

describe('copyWithTextarea', () => {
  it('copies the string it was given', () => {
    const area = installDocument(() => true)
    expect(copyWithTextarea('<svg></svg>')).toBe(true)
    expect(area.value).toBe('<svg></svg>')
  })
})
