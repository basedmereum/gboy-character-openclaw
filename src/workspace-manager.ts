import { readdir, readFile, writeFile, copyFile } from "node:fs/promises"
import { join, basename } from "node:path"
import { homedir } from "node:os"
import { fileExists, ensureDirectory, safeCopyFile, createTimestamp } from "./fs-utils.js"
import type { Character, BackupInfo, InstallResult, WorkspaceConfig } from "./types.js"

const DEFAULT_WORKSPACE = join(homedir(), ".openclaw", "workspace")
const DEFAULT_BACKUP_BASE = join(homedir(), ".openclaw", "backups", "characters")
const AVATAR_DIR = "avatars"

export function getDefaultConfig(): WorkspaceConfig {
  return {
    workspacePath: DEFAULT_WORKSPACE,
    backupBasePath: DEFAULT_BACKUP_BASE,
    avatarDirectory: AVATAR_DIR,
  }
}

export async function createBackup(
  config: WorkspaceConfig
): Promise<BackupInfo | null> {
  const { workspacePath, backupBasePath } = config

  const soulPath = join(workspacePath, "SOUL.md")
  const identityPath = join(workspacePath, "IDENTITY.md")
  const avatarDir = join(workspacePath, config.avatarDirectory)

  const hasSoul = await fileExists(soulPath)
  const hasIdentity = await fileExists(identityPath)

  if (!hasSoul && !hasIdentity) {
    return null
  }

  const timestamp = createTimestamp()
  const backupDir = join(backupBasePath, timestamp)
  await ensureDirectory(backupDir)

  if (hasSoul) {
    await copyFile(soulPath, join(backupDir, "SOUL.md"))
  }

  if (hasIdentity) {
    await copyFile(identityPath, join(backupDir, "IDENTITY.md"))
  }

  let hasAvatar = false
  if (await fileExists(avatarDir)) {
    const avatarBackupDir = join(backupDir, config.avatarDirectory)
    await ensureDirectory(avatarBackupDir)

    const avatarFiles = await readdir(avatarDir)
    for (const file of avatarFiles) {
      await copyFile(
        join(avatarDir, file),
        join(avatarBackupDir, file)
      )
      hasAvatar = true
    }
  }

  return {
    timestamp,
    directory: backupDir,
    hasSoul,
    hasIdentity,
    hasAvatar,
  }
}

export async function installCharacter(
  character: Character,
  config: WorkspaceConfig
): Promise<InstallResult> {
  const { workspacePath, avatarDirectory } = config

  const backup = await createBackup(config)

  await ensureDirectory(workspacePath)

  const installedFiles: string[] = []

  try {
    const soulDest = join(workspacePath, "SOUL.md")
    await copyFile(character.soulPath, soulDest)
    installedFiles.push(soulDest)

    const identityDest = join(workspacePath, "IDENTITY.md")
    const identityContent = await readFile(character.identityPath, "utf-8")
    const avatarRelativePath = character.avatarPath
      ? `${avatarDirectory}/${basename(character.avatarPath)}`
      : ""
    const updatedIdentity = updateAvatarPath(identityContent, avatarRelativePath)
    await writeFile(identityDest, updatedIdentity, "utf-8")
    installedFiles.push(identityDest)

    if (character.avatarPath) {
      const avatarDir = join(workspacePath, avatarDirectory)
      await ensureDirectory(avatarDir)
      const avatarDest = join(avatarDir, basename(character.avatarPath))
      await copyFile(character.avatarPath, avatarDest)
      installedFiles.push(avatarDest)
    }
  } catch (error) {
    if (backup) {
      await restoreFromBackup(backup, config)
    }
    throw new Error(
      `Failed to install character "${character.meta.name}": ${error instanceof Error ? error.message : String(error)}`
    )
  }

  return {
    character: character.meta,
    backup,
    installedFiles,
  }
}

export async function restoreFromBackup(
  backup: BackupInfo,
  config: WorkspaceConfig
): Promise<void> {
  const { workspacePath } = config

  await ensureDirectory(workspacePath)

  if (backup.hasSoul) {
    await safeCopyFile(
      join(backup.directory, "SOUL.md"),
      join(workspacePath, "SOUL.md")
    )
  }

  if (backup.hasIdentity) {
    await safeCopyFile(
      join(backup.directory, "IDENTITY.md"),
      join(workspacePath, "IDENTITY.md")
    )
  }

  if (backup.hasAvatar) {
    const backupAvatarDir = join(backup.directory, config.avatarDirectory)
    const destAvatarDir = join(workspacePath, config.avatarDirectory)
    await ensureDirectory(destAvatarDir)

    const avatarFiles = await readdir(backupAvatarDir)
    for (const file of avatarFiles) {
      await copyFile(
        join(backupAvatarDir, file),
        join(destAvatarDir, file)
      )
    }
  }
}

export async function listBackups(
  config: WorkspaceConfig
): Promise<ReadonlyArray<BackupInfo>> {
  const { backupBasePath } = config

  if (!(await fileExists(backupBasePath))) {
    return []
  }

  const entries = await readdir(backupBasePath, { withFileTypes: true })
  const backupDirs = entries
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => b.name.localeCompare(a.name))

  const backups: BackupInfo[] = []

  for (const dir of backupDirs) {
    const dirPath = join(backupBasePath, dir.name)
    const hasSoul = await fileExists(join(dirPath, "SOUL.md"))
    const hasIdentity = await fileExists(join(dirPath, "IDENTITY.md"))
    const hasAvatar = await fileExists(join(dirPath, "avatars"))

    backups.push({
      timestamp: dir.name,
      directory: dirPath,
      hasSoul,
      hasIdentity,
      hasAvatar,
    })
  }

  return backups
}

function updateAvatarPath(identityContent: string, avatarPath: string): string {
  const avatarLineRegex = /^avatar[_-]?path\s*[:=].*$/im
  const replacement = `avatar_path: ${avatarPath}`

  if (avatarLineRegex.test(identityContent)) {
    return identityContent.replace(avatarLineRegex, replacement)
  }

  return identityContent.trimEnd() + "\n\n" + replacement + "\n"
}
