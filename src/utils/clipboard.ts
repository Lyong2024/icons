/**
 * Copy text during a click.
 *
 * On HTTPS, `clipboard.write` is started in the same turn as the click and
 * the text promise resolves afterwards, so the browser still treats it as
 * the user's action. On plain HTTP (a LAN address is not a secure context)
 * that API is missing. A string the caller already has is selected into a
 * textarea and copied with `document.execCommand('copy')` in that same turn.
 * Waiting for a promise first spends the user gesture, so that copy usually fails.
 */
export async function copyTextLater(
  produce: string | (() => string | undefined | Promise<string | undefined>),
): Promise<boolean> {
  const clipboard = navigator.clipboard
  if (window.isSecureContext && typeof clipboard?.write === 'function') {
    try {
      const textPromise = typeof produce === 'string'
        ? Promise.resolve(produce)
        : Promise.resolve(produce())
      const blob = textPromise.then((text) => {
        if (!text)
          throw new Error('Nothing to copy')
        return new Blob([text], { type: 'text/plain' })
      })
      await clipboard.write([
        new ClipboardItem({ 'text/plain': blob }),
      ])
      return true
    }
    catch {
      // The secure API refused the write. Try the textarea path below.
    }
  }

  return copyInsecure(produce)
}

function isPromiseLike<T>(value: T | PromiseLike<T>): value is PromiseLike<T> {
  return typeof (value as PromiseLike<T> | null | undefined)?.then === 'function'
}

function copyInsecure(
  produce: string | (() => string | undefined | Promise<string | undefined>),
): boolean | Promise<boolean> {
  if (typeof produce !== 'function') {
    if (!produce)
      return false
    return copyWithTextarea(produce)
  }

  const produced = produce()
  if (isPromiseLike(produced)) {
    return Promise.resolve(produced).then((text) => {
      if (!text)
        return false
      return copyWithTextarea(text)
    })
  }
  if (!produced)
    return false
  return copyWithTextarea(produced)
}

export function copyWithTextarea(text: string): boolean {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.top = '0'
  area.style.left = '0'
  area.style.width = '1px'
  area.style.height = '1px'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.focus()
  area.select()
  area.setSelectionRange(0, area.value.length)
  let ok = false
  try {
    ok = document.execCommand('copy')
  }
  catch {
    ok = false
  }
  area.remove()
  return ok
}
