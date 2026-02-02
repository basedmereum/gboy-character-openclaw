# G*BOY Character Selector for OpenCLAW

OpenCLAW skill that lets users browse and install G*BOY universe characters as agent personalities. Ships 5 BLOC series characters, each themed around a G*BOY stat: Headcase (PSIONICS), Daydreamer (IMAGINATION), Thinktank (INTELLECT), Diehard (GUTS), and Inside Man (TRUST). Each character has a SOUL.md (values/tone), IDENTITY.md (name/emoji/avatar), and avatar image that get installed to the OpenCLAW workspace.

## Commands

```bash
npm run build        # tsup → dist/index.js
npm run dev          # tsup watch mode
npm test             # vitest run
npm run test:watch   # vitest watch
npm run typecheck    # tsc --noEmit
```

## Distribution

- **OpenCLAW skill**: Clone into `~/.openclaw/skills/gboy-character-selector`, run `npm install && npm run build`. Invoked as `/gboy-character-selector` inside OpenCLAW sessions.
- **npm package**: Published as `gboy-character-selector` on npm. Install with `npm install -g gboy-character-selector`.
- **GitHub**: https://github.com/basedmereum/gboy-character-openclaw

## CLI Usage

```bash
gboy-character-selector list      # List all characters
gboy-character-selector select    # Interactive character picker (default)
gboy-character-selector restore   # Restore from backup
```

## Architecture

```
src/
  index.ts              # Commander CLI entry point, command routing
  types.ts              # Zod schemas (CharacterMetaSchema) + readonly interfaces
  fs-utils.ts           # Shared: fileExists, ensureDirectory, safeCopyFile, createTimestamp
  character-library.ts  # Scan characters/, parse/validate YAML, load Character objects
  workspace-manager.ts  # Backup/install/restore to ~/.openclaw/workspace/
  cli.ts                # Interactive prompts (inquirer), formatted output (chalk)

characters/               # 5 BLOC stat archetype characters
  headcase/               # PSIONICS — mental discipline, pattern recognition
  daydreamer/             # IMAGINATION — visualization, creative engineering
  thinktank/              # INTELLECT — analytical rigor, puzzle-solving
  diehard/                # GUTS — conviction, resilience under pressure
  inside-man/             # TRUST — community building, reliability
```

- `character-library.ts` reads from `characters/` directory (relative to dist)
- `workspace-manager.ts` writes to `~/.openclaw/workspace/` (SOUL.md, IDENTITY.md, avatars/)
- Backups go to `~/.openclaw/backups/characters/<timestamp>/`
- Avatar files must be named `avatar.png` — the library resolves this exact filename

## Adding a Character

Create `characters/<slug>/` with:
- `character.yaml` — name, slug (lowercase alphanumeric + hyphens), emoji, description, series
- `SOUL.md` — personality, values, communication style, behavioral principles
- `IDENTITY.md` — name, emoji, vibe, avatar_path, presentation description
- `avatar.png` — character image (must be named `avatar.png`)

Slugs must match `/^[a-z0-9-]+$/`. The character.yaml is validated at runtime with Zod.

## Key Patterns

- **Immutability**: All interfaces use `readonly` properties and `ReadonlyArray`. No mutations.
- **Zod validation**: character.yaml parsed and validated against `CharacterMetaSchema`
- **Backup before install**: `installCharacter` always calls `createBackup` first, rolls back on failure
- **Avatar path rewriting**: IDENTITY.md's `avatar_path` line is rewritten to workspace-relative path on install
- **UUID timestamps**: Backups use ISO timestamp + 8-char UUID suffix for uniqueness

## Tests

Tests are in `tests/` using vitest. They use temp directories and fixture helpers — no mocks of the filesystem.

- `character-library.test.ts` — loading, validation, slug lookup, missing files, bad YAML
- `workspace-manager.test.ts` — backup creation, character installation, avatar path updates, restore, backup listing
