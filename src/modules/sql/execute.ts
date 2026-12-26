import type { Sqlite3Static } from '@sqlite.org/sqlite-wasm'
import { type Answer, type Issue, requestSchema, type Source, type Table, toSource } from './data'

const utf8 = new TextEncoder()
const functions = new Set([
  'count',
  'max',
  'min',
  'sum',
  'avg',
  'coalesce',
  'ifnull',
  'nullif',
  'iif',
  'lower',
  'upper',
  'length',
  'trim',
  'substr',
  'typeof',
  'abs',
  'like',
  'glob',
  'row_number',
  'rank',
  'dense_rank',
  'lag',
  'lead',
])
class Rejected extends Error {
  constructor(readonly issue: Issue) {
    super(issue.code)
  }
}

function query(api: Sqlite3Static, sql: string, source: Source): Table {
  const { capi: c, wasm: w } = api
  const db = new api.oo1.DB(':memory:')
  try {
    db.exec('PRAGMA temp_store=MEMORY; PRAGMA hard_heap_limit=33554432;')
    for (const { name, columns, rows } of source.tables) {
      db.exec(`CREATE TABLE ${name}(${columns.map((c) => `${c.name} ${c.type}`).join(',')});`)
      const insert = `INSERT INTO ${name} VALUES(${columns.map(() => '?').join(',')})`
      for (const row of rows) db.exec({ sql: insert, bind: row })
    }
    db.exec('PRAGMA query_only=ON')
    for (const [op, on] of [
      [c.SQLITE_DBCONFIG_DEFENSIVE, 1],
      [c.SQLITE_DBCONFIG_ENABLE_LOAD_EXTENSION, 0],
      [c.SQLITE_DBCONFIG_TRUSTED_SCHEMA, 0],
    ] as const) {
      if (c.sqlite3_db_config(db, op, on, 0)) throw new Rejected({ code: 'unavailable' })
    }
    for (const [op, n] of [
      [c.SQLITE_LIMIT_LENGTH, 65536],
      [c.SQLITE_LIMIT_COLUMN, 16],
      [c.SQLITE_LIMIT_EXPR_DEPTH, 20],
      [c.SQLITE_LIMIT_SQL_LENGTH, 8192],
      [c.SQLITE_LIMIT_ATTACHED, 0],
      [c.SQLITE_LIMIT_VARIABLE_NUMBER, 0],
      [c.SQLITE_LIMIT_COMPOUND_SELECT, 8],
      [c.SQLITE_LIMIT_LIKE_PATTERN_LENGTH, 256],
      [c.SQLITE_LIMIT_VDBE_OP, 10000],
    ] as const)
      c.sqlite3_limit(db, op, n)
    const readable = new Set(source.tables.map((t) => t.name))
    let denied = false
    const rc = c.sqlite3_set_authorizer(
      db,
      (_, action, table, column) => {
        if (
          action === c.SQLITE_SELECT ||
          (action === c.SQLITE_READ && table && readable.has(table)) ||
          (action === c.SQLITE_FUNCTION && column && functions.has(column.toLowerCase()))
        )
          return c.SQLITE_OK
        denied = true
        return c.SQLITE_DENY
      },
      0,
    )
    if (rc) throw new Rejected({ code: 'unavailable' })
    let remaining = 1000
    c.sqlite3_progress_handler(db, 100, () => Number(--remaining <= 0), 0)
    return w.scopedAllocCall(() => {
      const [base, length] = w.scopedAllocCString(sql, true)
      const out = w.scopedAlloc(8),
        tail = w.scopedAlloc(8)
      let stmt = 0,
        offset = 0
      function fail(code: number) {
        const at = Number(c.sqlite3_error_offset(db))
        const issue: Issue = {
          code: denied
            ? 'restricted'
            : remaining <= 0 || code === c.SQLITE_TOOBIG || code === c.SQLITE_NOMEM
              ? 'limit'
              : 'syntax',
          detail: c.sqlite3_errmsg(db).slice(0, 300),
        }
        if (at >= 0)
          issue.line = new TextDecoder()
            .decode(utf8.encode(sql).slice(0, offset + at))
            .split('\n').length
        throw new Rejected(issue)
      }
      try {
        // Pointer input keeps the parser's byte tail, including quoted punctuation and comments.
        while (offset < length) {
          const result = c.sqlite3_prepare_v3(
            db,
            base + offset,
            length - offset,
            c.SQLITE_PREPARE_NO_VTAB,
            out,
            tail,
          )
          if (result !== c.SQLITE_OK) fail(result)
          const next = w.peekPtr(out)
          if (next && stmt) {
            c.sqlite3_finalize(next)
            throw new Rejected({ code: 'single' })
          }
          if (next) stmt = next
          const end = w.peekPtr(tail) - base
          if (end <= offset || end > length) throw new Rejected({ code: 'single' })
          offset = end
        }
        if (!stmt) throw new Rejected({ code: 'single' })
        const count = c.sqlite3_column_count(stmt)
        if (
          !count ||
          !c.sqlite3_stmt_readonly(stmt) ||
          c.sqlite3_stmt_isexplain(stmt) ||
          c.sqlite3_bind_parameter_count(stmt)
        )
          throw new Rejected({ code: 'restricted' })
        const columns = Array.from({ length: count }, (_, i) => c.sqlite3_column_name(stmt, i))
        const rows: Table['rows'] = []
        let bytes = utf8.encode(JSON.stringify(columns)).length
        for (;;) {
          const step = c.sqlite3_step(stmt)
          if (step === c.SQLITE_DONE) break
          if (step !== c.SQLITE_ROW) fail(step)
          if (rows.length >= 256) throw new Rejected({ code: 'limit' })
          const row = columns.map((_, i) => {
            const kind = c.sqlite3_column_type(stmt, i)
            if (kind === c.SQLITE_NULL) return null
            if (kind === c.SQLITE_INTEGER) {
              const n = Number(c.sqlite3_column_int64(stmt, i))
              if (Number.isSafeInteger(n)) return n
            }
            if (kind === c.SQLITE_TEXT) {
              const text = c.sqlite3_column_text(stmt, i)
              if (utf8.encode(text).length === c.sqlite3_column_bytes(stmt, i)) return text
            }
            // Keep REAL distinct from an INTEGER ticket ID, even when integral.
            if (kind === c.SQLITE_FLOAT) return `${c.sqlite3_column_double(stmt, i)} (REAL)`
            throw new Rejected({ code: 'restricted' })
          })
          bytes += utf8.encode(JSON.stringify(row)).length + 1
          if (bytes > 65536) throw new Rejected({ code: 'limit' })
          rows.push(row)
        }
        return { columns, rows }
      } finally {
        if (stmt) c.sqlite3_finalize(stmt)
      }
    })
  } finally {
    db.close()
  }
}

export function execute(api: Sqlite3Static, input: unknown): Answer {
  const req = requestSchema.safeParse(input)
  if (!req.success || req.data.sql.includes('\0') || utf8.encode(req.data.sql).length > 8192)
    return { ok: false, error: { code: 'limit' } }
  try {
    return {
      ok: true,
      version: api.capi.sqlite3_libversion(),
      tables: req.data.sets.map((data) =>
        query(api, req.data.sql, 'tables' in data ? data : toSource(data)),
      ),
    }
  } catch (e) {
    return { ok: false, error: e instanceof Rejected ? e.issue : { code: 'unavailable' } }
  }
}
