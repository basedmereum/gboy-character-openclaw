import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { mkdir, writeFile, readFile, rm, access } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import {
  createBackup,
  installCharacter,
  restoreFromBackup,
  listBackups,
} from "../src/workspace-manager.js"
import type { Character, WorkspaceConfig } from "../src/types.js"

const TEST_BASE = join(tmpdir(), "gboy-test-workspace")

function createTestConfig(): WorkspaceConfig {
  return {
    workspacePath: join(TEST_BASE, "workspace"),
    backupBasePath: join(TEST_BASE, "backups"),
    avatarDirectory: "avatars",
  }
}

async function createWorkspaceFiles(
  config: WorkspaceConfig,
  opts: { soul?: string; identity?: string; avatar?: boolean } = {}
): Promise<void> {
  await mkdir(config.workspacePath, { recursive: true })

  if (opts.soul) {
    await writeFile(join(config.workspacePath, "SOUL.md"), opts.soul, "utf-8")
  }
  if (opts.identity) {
    await writeFile(
      join(config.workspacePath, "IDENTITY.md"),
      opts.identity,
      "utf-8"
    )
  }
  if (opts.avatar) {
    const avatarDir = join(config.workspacePath, config.avatarDirectory)
    await mkdir(avatarDir, { recursive: true })
    await writeFile(join(avatarDir, "old-avatar.png"), Buffer.from("old"))
  }
}

async function createTestCharacter(baseDir: string): Promise<Character> {
  const charDir = join(baseDir, "test-char")
  await mkdir(charDir, { recursive: true })

  await writeFile(join(charDir, "SOUL.md"), "# New Soul\nI am a test.", "utf-8")
  await writeFile(
    join(charDir, "IDENTITY.md"),
    "# New Identity\navatar_path: original/path.png",
    "utf-8"
  )
  await writeFile(join(charDir, "avatar.png"), Buffer.from("new-avatar-data"))

  return {
    meta: {
      name: "Test Character",
      slug: "test-char",
      emoji: "🎮",
      description: "A test character",
      series: "Test Series",
    },
    soulPath: join(charDir, "SOUL.md"),
    identityPath: join(charDir, "IDENTITY.md"),
    avatarPath: join(charDir, "avatar.png"),
    directory: charDir,
  }
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

describe("workspace-manager", () => {
  let config: WorkspaceConfig

  beforeEach(async () => {
    await mkdir(TEST_BASE, { recursive: true })
    config = createTestConfig()
  })

  afterEach(async () => {
    await rm(TEST_BASE, { recursive: true, force: true })
  })

  describe("createBackup", () => {
    it("returns null when workspace has no files", async () => {
      await mkdir(config.workspacePath, { recursive: true })
      const backup = await createBackup(config)
      expect(backup).toBeNull()
    })

    it("backs up existing SOUL.md and IDENTITY.md", async () => {
      await createWorkspaceFiles(config, {
        soul: "# Old Soul",
        identity: "# Old Identity",
      })

      const backup = await createBackup(config)
      expect(backup).not.toBeNull()
      expect(backup!.hasSoul).toBe(true)
      expect(backup!.hasIdentity).toBe(true)

      const backedUpSoul = await readFile(
        join(backup!.directory, "SOUL.md"),
        "utf-8"
      )
      expect(backedUpSoul).toBe("# Old Soul")
    })

    it("backs up avatar files", async () => {
      await createWorkspaceFiles(config, {
        soul: "# Soul",
        avatar: true,
      })

      const backup = await createBackup(config)
      expect(backup!.hasAvatar).toBe(true)

      const avatarExists = await fileExists(
        join(backup!.directory, "avatars", "old-avatar.png")
      )
      expect(avatarExists).toBe(true)
    })

    it("creates unique timestamped backup directories", async () => {
      await createWorkspaceFiles(config, { soul: "# Soul" })

      const backup1 = await createBackup(config)
      const backup2 = await createBackup(config)

      expect(backup1!.directory).not.toBe(backup2!.directory)
    })
  })

  describe("installCharacter", () => {
    it("installs character files to workspace", async () => {
      await mkdir(config.workspacePath, { recursive: true })
      const character = await createTestCharacter(TEST_BASE)

      const result = await installCharacter(character, config)

      expect(result.character.slug).toBe("test-char")
      expect(result.installedFiles.length).toBeGreaterThan(0)

      const soul = await readFile(
        join(config.workspacePath, "SOUL.md"),
        "utf-8"
      )
      expect(soul).toBe("# New Soul\nI am a test.")
    })

    it("updates avatar path in IDENTITY.md", async () => {
      await mkdir(config.workspacePath, { recursive: true })
      const character = await createTestCharacter(TEST_BASE)

      await installCharacter(character, config)

      const identity = await readFile(
        join(config.workspacePath, "IDENTITY.md"),
        "utf-8"
      )
      expect(identity).toContain("avatar_path: avatars/avatar.png")
    })

    it("copies avatar to workspace avatars directory", async () => {
      await mkdir(config.workspacePath, { recursive: true })
      const character = await createTestCharacter(TEST_BASE)

      await installCharacter(character, config)

      const avatarExists = await fileExists(
        join(config.workspacePath, "avatars", "avatar.png")
      )
      expect(avatarExists).toBe(true)
    })

    it("creates backup before installing", async () => {
      await createWorkspaceFiles(config, {
        soul: "# Existing Soul",
        identity: "# Existing Identity",
      })
      const character = await createTestCharacter(TEST_BASE)

      const result = await installCharacter(character, config)

      expect(result.backup).not.toBeNull()
      expect(result.backup!.hasSoul).toBe(true)
    })

    it("returns null backup when workspace was empty", async () => {
      await mkdir(config.workspacePath, { recursive: true })
      const character = await createTestCharacter(TEST_BASE)

      const result = await installCharacter(character, config)
      expect(result.backup).toBeNull()
    })
  })

  describe("restoreFromBackup", () => {
    it("restores SOUL.md and IDENTITY.md from backup", async () => {
      await createWorkspaceFiles(config, {
        soul: "# Original",
        identity: "# Original Identity",
      })

      const backup = await createBackup(config)

      await writeFile(
        join(config.workspacePath, "SOUL.md"),
        "# Overwritten",
        "utf-8"
      )

      await restoreFromBackup(backup!, config)

      const restored = await readFile(
        join(config.workspacePath, "SOUL.md"),
        "utf-8"
      )
      expect(restored).toBe("# Original")
    })
  })

  describe("listBackups", () => {
    it("returns empty array when no backups exist", async () => {
      const backups = await listBackups(config)
      expect(backups).toEqual([])
    })

    it("lists backups sorted newest first", async () => {
      await createWorkspaceFiles(config, { soul: "# Soul" })

      await createBackup(config)
      await createBackup(config)

      const backups = await listBackups(config)
      expect(backups.length).toBeGreaterThanOrEqual(2)

      if (backups.length >= 2) {
        expect(backups[0]!.timestamp >= backups[1]!.timestamp).toBe(true)
      }
    })
  })
})
