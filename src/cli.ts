import { select, confirm } from "@inquirer/prompts"
import chalk from "chalk"
import { readFile } from "node:fs/promises"
import type { Character, BackupInfo, WorkspaceConfig } from "./types.js"
import { listCharacters } from "./character-library.js"
import {
  installCharacter,
  listBackups,
  restoreFromBackup,
} from "./workspace-manager.js"

function formatCharacterChoice(character: Character): {
  name: string
  value: string
  description: string
} {
  return {
    name: `${character.meta.emoji}  ${character.meta.name}`,
    value: character.meta.slug,
    description: character.meta.description,
  }
}

function formatBackupChoice(backup: BackupInfo): {
  name: string
  value: string
  description: string
} {
  const parts: string[] = []
  if (backup.hasSoul) parts.push("SOUL.md")
  if (backup.hasIdentity) parts.push("IDENTITY.md")
  if (backup.hasAvatar) parts.push("avatar")

  return {
    name: backup.timestamp,
    value: backup.directory,
    description: `Contains: ${parts.join(", ")}`,
  }
}

export async function listCommand(libraryPath: string): Promise<void> {
  const characters = await listCharacters(libraryPath)

  if (characters.length === 0) {
    console.log(chalk.yellow("No characters found in library."))
    return
  }

  console.log(chalk.bold("\nG*BOY Universe Characters\n"))

  for (const character of characters) {
    console.log(
      `  ${character.meta.emoji}  ${chalk.bold(character.meta.name)} ${chalk.dim(`(${character.meta.series})`)}`
    )
    console.log(`     ${chalk.dim(character.meta.description)}`)
    console.log()
  }

  console.log(chalk.dim(`${characters.length} character(s) available`))
}

export async function selectCommand(
  libraryPath: string,
  config: WorkspaceConfig
): Promise<void> {
  const characters = await listCharacters(libraryPath)

  if (characters.length === 0) {
    console.log(chalk.yellow("No characters found in library."))
    return
  }

  const choices = characters.map(formatCharacterChoice)

  const selectedSlug = await select({
    message: "Select a G*BOY universe character:",
    choices,
  })

  const character = characters.find((c) => c.meta.slug === selectedSlug)
  if (!character) {
    console.log(chalk.red(`Character "${selectedSlug}" not found.`))
    return
  }

  console.log(
    chalk.bold(`\n${character.meta.emoji}  ${character.meta.name}`)
  )
  console.log(chalk.dim(character.meta.description))

  try {
    const soulPreview = await readFile(character.soulPath, "utf-8")
    const previewLines = soulPreview.split("\n").slice(0, 5).join("\n")
    console.log(chalk.dim("\nPersonality preview:"))
    console.log(chalk.dim(previewLines))
    if (soulPreview.split("\n").length > 5) {
      console.log(chalk.dim("..."))
    }
  } catch {
    // Preview not available
  }

  console.log()

  const confirmed = await confirm({
    message: `Install ${character.meta.name} as your OpenCLAW character?`,
    default: true,
  })

  if (!confirmed) {
    console.log(chalk.dim("Selection cancelled."))
    return
  }

  try {
    const result = await installCharacter(character, config)

    console.log(
      chalk.green(
        `\n${character.meta.emoji}  ${character.meta.name} installed successfully!`
      )
    )

    if (result.backup) {
      console.log(
        chalk.dim(`Backup saved to: ${result.backup.directory}`)
      )
    }

    console.log(chalk.dim("\nInstalled files:"))
    for (const file of result.installedFiles) {
      console.log(chalk.dim(`  ${file}`))
    }

    console.log(
      chalk.yellow(
        "\nRestart your OpenCLAW session to apply the new character."
      )
    )
  } catch (error) {
    console.log(
      chalk.red(
        `Failed to install character: ${error instanceof Error ? error.message : String(error)}`
      )
    )
  }
}

export async function restoreCommand(config: WorkspaceConfig): Promise<void> {
  const backups = await listBackups(config)

  if (backups.length === 0) {
    console.log(chalk.yellow("No backups found."))
    return
  }

  const choices = backups.map(formatBackupChoice)

  const selectedDir = await select({
    message: "Select a backup to restore:",
    choices,
  })

  const backup = backups.find((b) => b.directory === selectedDir)
  if (!backup) {
    console.log(chalk.red("Backup not found."))
    return
  }

  const confirmed = await confirm({
    message: "Restore this backup? Current files will be overwritten.",
    default: false,
  })

  if (!confirmed) {
    console.log(chalk.dim("Restore cancelled."))
    return
  }

  try {
    await restoreFromBackup(backup, config)
    console.log(chalk.green("Backup restored successfully!"))
    console.log(
      chalk.yellow("Restart your OpenCLAW session to apply changes.")
    )
  } catch (error) {
    console.log(
      chalk.red(
        `Failed to restore backup: ${error instanceof Error ? error.message : String(error)}`
      )
    )
  }
}
