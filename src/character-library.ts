import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { parse as parseYaml } from "yaml"
import { fileExists } from "./fs-utils.js"
import { CharacterMetaSchema } from "./types.js"
import type { Character, CharacterMeta } from "./types.js"

const REQUIRED_FILES = ["character.yaml", "SOUL.md", "IDENTITY.md"] as const
const SLUG_PATTERN = /^[a-z0-9-]+$/

async function parseCharacterYaml(yamlPath: string): Promise<CharacterMeta> {
  const content = await readFile(yamlPath, "utf-8")
  const raw: unknown = parseYaml(content)
  return CharacterMetaSchema.parse(raw)
}

async function validateCharacterDirectory(
  dirPath: string
): Promise<ReadonlyArray<string>> {
  const missing: string[] = []

  for (const file of REQUIRED_FILES) {
    const exists = await fileExists(join(dirPath, file))
    if (!exists) {
      missing.push(file)
    }
  }

  return missing
}

async function loadCharacter(dirPath: string): Promise<Character> {
  const missing = await validateCharacterDirectory(dirPath)
  if (missing.length > 0) {
    throw new Error(
      `Character directory ${dirPath} missing required files: ${missing.join(", ")}`
    )
  }

  const meta = await parseCharacterYaml(join(dirPath, "character.yaml"))
  const avatarPath = join(dirPath, "avatar.png")
  const hasAvatar = await fileExists(avatarPath)

  return {
    meta,
    soulPath: join(dirPath, "SOUL.md"),
    identityPath: join(dirPath, "IDENTITY.md"),
    avatarPath: hasAvatar ? avatarPath : "",
    directory: dirPath,
  }
}

export async function listCharacters(
  libraryPath: string
): Promise<ReadonlyArray<Character>> {
  const entries = await readdir(libraryPath, { withFileTypes: true })
  const directories = entries.filter((entry) => entry.isDirectory())

  const results: Character[] = []

  for (const dir of directories) {
    const dirPath = join(libraryPath, dir.name)
    try {
      const character = await loadCharacter(dirPath)
      results.push(character)
    } catch {
      // Skip invalid character directories — validation errors are expected
      // for non-character subdirectories. Use validateLibrary() for diagnostics.
    }
  }

  return results
}

export async function getCharacter(
  libraryPath: string,
  slug: string
): Promise<Character | null> {
  if (!SLUG_PATTERN.test(slug)) {
    return null
  }

  const characters = await listCharacters(libraryPath)
  return characters.find((c) => c.meta.slug === slug) ?? null
}

export async function validateLibrary(
  libraryPath: string
): Promise<ReadonlyArray<{ directory: string; errors: ReadonlyArray<string> }>> {
  const entries = await readdir(libraryPath, { withFileTypes: true })
  const directories = entries.filter((entry) => entry.isDirectory())

  const issues: { directory: string; errors: ReadonlyArray<string> }[] = []

  for (const dir of directories) {
    const dirPath = join(libraryPath, dir.name)
    const missing = await validateCharacterDirectory(dirPath)
    if (missing.length > 0) {
      issues.push({
        directory: dir.name,
        errors: missing.map((f) => `Missing ${f}`),
      })
    }
  }

  return issues
}
