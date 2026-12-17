import type { AppState, Group } from './types'

/** A backup file: every real group, so the holder can keep a copy off the phone */
interface BackupFile {
  app: 'ajo-book'
  version: 1
  savedAt: string
  holderName: string
  groups: Group[]
}

export function backupFileName(now = new Date()): string {
  return `ajo-book-backup-${now.toISOString().slice(0, 10)}.json`
}

export function makeBackup(state: AppState, now = new Date()): string {
  const file: BackupFile = {
    app: 'ajo-book',
    version: 1,
    savedAt: now.toISOString(),
    holderName: state.holderName,
    groups: state.groups.filter((g) => !g.example),
  }
  return JSON.stringify(file)
}

/** Reads a backup file, or says in plain words why it can't */
export function readBackup(text: string): { groups: Group[]; savedAt: string; holderName: string } | { error: string } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { error: "This isn't an Ajo Book backup file." }
  }
  const f = data as Partial<BackupFile>
  if (f?.app !== 'ajo-book' || !Array.isArray(f.groups)) return { error: "This isn't an Ajo Book backup file." }
  const ok = f.groups.every(
    (g) =>
      g &&
      typeof g.id === 'string' &&
      typeof g.name === 'string' &&
      typeof g.amount === 'number' &&
      Array.isArray(g.members) &&
      typeof g.payments === 'object' &&
      typeof g.payouts === 'object',
  )
  if (!ok) return { error: 'This backup file is damaged. Try another copy.' }
  return {
    groups: f.groups.map((g) => ({ ...g, history: Array.isArray(g.history) ? g.history : [], example: undefined })),
    savedAt: f.savedAt ?? '',
    holderName: f.holderName ?? '',
  }
}

/** Groups from the backup replace the same groups on the phone; others on the phone stay */
export function mergeBackup(current: Group[], restored: Group[]): Group[] {
  const ids = new Set(restored.map((g) => g.id))
  return [...restored, ...current.filter((g) => !ids.has(g.id))]
}

/** Send the file somewhere safe: the share sheet on phones (WhatsApp, Drive…), a download elsewhere */
export function saveBackup(text: string, name = backupFileName()): Promise<'shared' | 'downloaded' | 'cancelled'> {
  return saveFile(text, name, 'application/json')
}

export async function saveFile(text: string, name: string, type: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([text], name, { type })
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
      return 'shared'
    } catch {
      return 'cancelled'
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
