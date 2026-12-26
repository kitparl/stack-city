import type { Level } from './model'

const files = import.meta.glob<Level[]>('./levels/*.ts', { import: 'default' })
/** Which file holds a level. Each file is its own download. */
const home: Record<string, string> = {
  RAG: 'ai',
  ML: 'ai',
  AGT: 'ai',
  NET: 'sys',
  OPS: 'sys',
  OS: 'sys',
}
export async function findLevel(id: string): Promise<Level> {
  const subject = id.split('-')[0] ?? ''
  const list = await files[`./levels/${home[subject] ?? subject.toLowerCase()}.ts`]?.()
  const found = list?.find((l) => l.id === id)
  if (!found) throw Error(`missing level ${id}`)
  return found
}
