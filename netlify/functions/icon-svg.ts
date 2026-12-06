import process from 'node:process'
import { renderIconSvg } from '../../server/icon-svg-http.ts'

export default function handler(request: Request): Promise<Response> {
  return renderIconSvg(request, process.cwd())
}
