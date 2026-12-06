/** HTML comments are not valid in TSX. Already-converted JSX comments are left alone. */
export function htmlCommentsToJsx(code: string) {
  return code.replaceAll('<!--', '{/*').replaceAll('-->', '*/}')
}

function transformToReactJSX(jsx: string) {
  const reactJSX = jsx
    .replace(/(class|(stroke-\w+)|(\w+:\w+))=/g, (i) => {
      if (i === 'class=')
        return 'className='
      return i.split(/[:\-]/)
        .map((i, idx) => idx === 0
          ? i.toLowerCase()
          : i[0].toUpperCase() + i.slice(1).toLowerCase())
        .join('')
    })
  return htmlCommentsToJsx(reactJSX)
}

/**
 * Camel-case hyphenated attribute names only.
 * The match is the name (`fill-rule=`), never path data or attribute values.
 * `stroke-*` stays for `transformToReactJSX`, which also rewrites `class` and `xmlns:*`.
 */
function camelCaseAttributeNames(html: string, camelCase: boolean) {
  if (!camelCase)
    return html
  return html.replace(/([\w-]+)=/g, (raw) => {
    const words = raw.split('-')
    if (words.length === 1 || words[0] === 'stroke')
      return raw
    return words
      .map((word, idx) => idx === 0
        ? word.toLowerCase()
        : word[0].toUpperCase() + word.slice(1).toLowerCase())
      .join('')
  })
}

export function HtmlToJSX(html: string, reactJSX = false, camelCase = reactJSX) {
  const jsx = camelCaseAttributeNames(html, camelCase)
  return reactJSX
    ? transformToReactJSX(jsx)
    : jsx
}
