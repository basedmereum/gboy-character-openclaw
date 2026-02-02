import { z } from "zod"

export const CharacterMetaSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  emoji: z.string().min(1),
  description: z.string().min(1),
  series: z.string().min(1),
})

export type CharacterMeta = z.infer<typeof CharacterMetaSchema>

export interface Character {
  readonly meta: CharacterMeta
  readonly soulPath: string
  readonly identityPath: string
  readonly avatarPath: string
  readonly directory: string
}

export interface BackupInfo {
  readonly timestamp: string
  readonly directory: string
  readonly hasSoul: boolean
  readonly hasIdentity: boolean
  readonly hasAvatar: boolean
}

export interface InstallResult {
  readonly character: CharacterMeta
  readonly backup: BackupInfo | null
  readonly installedFiles: ReadonlyArray<string>
}

export interface WorkspaceConfig {
  readonly workspacePath: string
  readonly backupBasePath: string
  readonly avatarDirectory: string
}
