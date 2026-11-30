import { db } from '../db/db'

export interface BackupFile {
  version: number
  exportedAt: number
  tables: Record<string, unknown[]>
}

function analysesToExport(row: unknown): unknown {
  if (!row || typeof row !== 'object') return row
  const record = row as Record<string, unknown>
  if (record.evals instanceof ArrayBuffer) {
    return { ...record, evals: Array.from(new Int16Array(record.evals)) }
  }
  return row
}

function analysesToImport(row: unknown): unknown {
  if (!row || typeof row !== 'object') return row
  const record = row as Record<string, unknown>
  if (Array.isArray(record.evals)) {
    const buffer = new ArrayBuffer(record.evals.length * 2)
    const view = new Int16Array(buffer)
    for (let i = 0; i < record.evals.length; i += 1) {
      view[i] = Number(record.evals[i])
    }
    return { ...record, evals: buffer }
  }
  return row
}

export async function exportAllData(): Promise<BackupFile> {
  const tables: Record<string, unknown[]> = {}
  for (const table of db.tables) {
    const rows = await table.toArray()
    tables[table.name] =
      table.name === 'analyses' ? rows.map(analysesToExport) : rows
  }
  return { version: 1, exportedAt: Date.now(), tables }
}

export function downloadBackup(data: BackupFile): void {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `tempo-backup-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export async function importAllData(parsed: unknown): Promise<void> {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup file.')
  }
  const backup = parsed as { tables?: unknown }
  if (!backup.tables || typeof backup.tables !== 'object') {
    throw new Error('Backup is missing table data.')
  }
  const tables = backup.tables as Record<string, unknown>
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      await table.clear()
    }
    for (const table of db.tables) {
      const rows = tables[table.name]
      if (!Array.isArray(rows)) continue
      const converted =
        table.name === 'analyses'
          ? rows.map(analysesToImport)
          : rows
      if (converted.length > 0) {
        await table.bulkPut(converted as never)
      }
    }
  })
}

export async function clearAllData(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      await table.clear()
    }
  })
}