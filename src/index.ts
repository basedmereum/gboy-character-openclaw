import { Command } from "commander"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import { listCommand, selectCommand, restoreCommand } from "./cli.js"
import { getDefaultConfig } from "./workspace-manager.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

function resolveLibraryPath(): string {
  return join(__dirname, "..", "characters")
}

const program = new Command()

program
  .name("gboy-character-selector")
  .description(
    "Select characters from the G*BOY universe for your OpenCLAW agent personality"
  )
  .version("1.0.0")

program
  .command("list")
  .description("List all available G*BOY universe characters")
  .action(async () => {
    const libraryPath = resolveLibraryPath()
    await listCommand(libraryPath)
  })

program
  .command("select")
  .description("Interactively select and install a G*BOY universe character")
  .action(async () => {
    const libraryPath = resolveLibraryPath()
    const config = getDefaultConfig()
    await selectCommand(libraryPath, config)
  })

program
  .command("restore")
  .description("Restore a previous character from backup")
  .action(async () => {
    const config = getDefaultConfig()
    await restoreCommand(config)
  })

program.action(async () => {
  const libraryPath = resolveLibraryPath()
  const config = getDefaultConfig()
  await selectCommand(libraryPath, config)
})

program.parseAsync().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  process.stderr.write(`Error: ${message}\n`)
  process.exit(1)
})
