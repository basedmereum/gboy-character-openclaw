import { access, mkdir } from "node:fs/promises"
import { dirname } from "node:path"
import { copyFile } from "node:fs/promises"
import { randomUUID } from "node:crypto"

export async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

export async function ensureDirectory(dirPath: string): Promise<void> {
  await mkdir(dirPath, { recursive: true })
}

export async function safeCopyFile(src: string, dest: string): Promise<void> {
  await ensureDirectory(dirname(dest))
  await copyFile(src, dest)
}

export function createTimestamp(): string {
  const base = new Date().toISOString().replace(/[:.]/g, "-")
  const suffix = randomUUID().slice(0, 8)
  return `${base}-${suffix}`
}
