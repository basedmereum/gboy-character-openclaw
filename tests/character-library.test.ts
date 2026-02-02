import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { mkdir, writeFile, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { listCharacters, getCharacter, validateLibrary } from "../src/character-library.js"

const TEST_DIR = join(tmpdir(), "gboy-test-library")

async function createCharacterFixture(
  slug: string,
  overrides: {
    yaml?: string
    skipSoul?: boolean
    skipIdentity?: boolean
  } = {}
): Promise<void> {
  const charDir = join(TEST_DIR, slug)
  await mkdir(charDir, { recursive: true })

  const yaml = overrides.yaml ?? `
name: "Test ${slug}"
slug: ${slug}
emoji: "🎮"
description: "A test character"
series: "Test Series"
`
  await writeFile(join(charDir, "character.yaml"), yaml, "utf-8")

  if (!overrides.skipSoul) {
    await writeFile(join(charDir, "SOUL.md"), `# Soul of ${slug}`, "utf-8")
  }

  if (!overrides.skipIdentity) {
    await writeFile(join(charDir, "IDENTITY.md"), `# Identity of ${slug}`, "utf-8")
  }
}

describe("character-library", () => {
  beforeEach(async () => {
    await mkdir(TEST_DIR, { recursive: true })
  })

  afterEach(async () => {
    await rm(TEST_DIR, { recursive: true, force: true })
  })

  describe("listCharacters", () => {
    it("returns empty array for empty directory", async () => {
      const result = await listCharacters(TEST_DIR)
      expect(result).toEqual([])
    })

    it("loads valid characters", async () => {
      await createCharacterFixture("alpha")
      await createCharacterFixture("beta")

      const result = await listCharacters(TEST_DIR)
      expect(result).toHaveLength(2)

      const slugs = result.map((c) => c.meta.slug)
      expect(slugs).toContain("alpha")
      expect(slugs).toContain("beta")
    })

    it("skips directories with missing required files", async () => {
      await createCharacterFixture("valid")
      await createCharacterFixture("invalid", { skipSoul: true })

      const result = await listCharacters(TEST_DIR)
      expect(result).toHaveLength(1)
      expect(result[0]?.meta.slug).toBe("valid")
    })

    it("skips directories with invalid yaml", async () => {
      await createCharacterFixture("valid")
      await createCharacterFixture("bad-yaml", {
        yaml: "name: 123\nslug: INVALID_SLUG!!\n",
      })

      const result = await listCharacters(TEST_DIR)
      expect(result).toHaveLength(1)
    })

    it("populates character paths correctly", async () => {
      await createCharacterFixture("test-char")

      const result = await listCharacters(TEST_DIR)
      const char = result[0]!
      expect(char.soulPath).toBe(join(TEST_DIR, "test-char", "SOUL.md"))
      expect(char.identityPath).toBe(join(TEST_DIR, "test-char", "IDENTITY.md"))
      expect(char.directory).toBe(join(TEST_DIR, "test-char"))
    })

    it("sets empty avatar path when avatar.png is missing", async () => {
      await createCharacterFixture("no-avatar")

      const result = await listCharacters(TEST_DIR)
      expect(result[0]?.avatarPath).toBe("")
    })

    it("sets avatar path when avatar.png exists", async () => {
      await createCharacterFixture("with-avatar")
      await writeFile(
        join(TEST_DIR, "with-avatar", "avatar.png"),
        Buffer.from("fake-png"),
      )

      const result = await listCharacters(TEST_DIR)
      expect(result[0]?.avatarPath).toBe(
        join(TEST_DIR, "with-avatar", "avatar.png")
      )
    })
  })

  describe("getCharacter", () => {
    it("returns matching character by slug", async () => {
      await createCharacterFixture("target")
      await createCharacterFixture("other")

      const result = await getCharacter(TEST_DIR, "target")
      expect(result).not.toBeNull()
      expect(result?.meta.slug).toBe("target")
    })

    it("returns null for non-existent slug", async () => {
      await createCharacterFixture("exists")

      const result = await getCharacter(TEST_DIR, "nope")
      expect(result).toBeNull()
    })
  })

  describe("validateLibrary", () => {
    it("returns empty array for valid library", async () => {
      await createCharacterFixture("valid-1")
      await createCharacterFixture("valid-2")

      const issues = await validateLibrary(TEST_DIR)
      expect(issues).toEqual([])
    })

    it("reports missing files", async () => {
      await createCharacterFixture("incomplete", { skipSoul: true })

      const issues = await validateLibrary(TEST_DIR)
      expect(issues).toHaveLength(1)
      expect(issues[0]?.directory).toBe("incomplete")
      expect(issues[0]?.errors).toContain("Missing SOUL.md")
    })

    it("reports multiple missing files", async () => {
      await createCharacterFixture("bare", {
        skipSoul: true,
        skipIdentity: true,
      })

      const issues = await validateLibrary(TEST_DIR)
      expect(issues[0]?.errors).toHaveLength(2)
    })
  })
})
