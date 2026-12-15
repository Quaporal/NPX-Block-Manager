# NPX Block Manager — User Guide

A WordPress plugin that gives administrators control over the block editor: turn blocks off, move blocks between inserter categories, hide block patterns, and restrict blocks per post type.

Developing or changing the plugin? Start with [AGENTS.md](./AGENTS.md). Technical references: [Architecture](./docs/ARCHITECTURE.md) · [Data model](./docs/DATA-MODEL.md) · [REST API](./docs/REST-API.md) · [Hooks](./docs/HOOKS.md) · [Changelog](./CHANGELOG.md).

## Contents

1. [Overview](#overview)
2. [Installation](#installation)
3. [Blocks tab](#blocks-tab)
4. [Categories tab](#categories-tab)
5. [Patterns tab](#patterns-tab)
6. [Post Types tab](#post-types-tab)
7. [Controlling settings from code](#controlling-settings-from-code)
8. [Translations](#translations)
9. [Security](#security)
10. [Uninstalling](#uninstalling)

## Overview

**Settings → Block Manager** has four tabs:

| Tab | Purpose | Stored in |
|---|---|---|
| Blocks | Turn blocks on or off everywhere | `npx_bm_disabled_blocks` |
| Categories | Move blocks to another inserter category | `npx_bm_categories` |
| Patterns | Hide patterns, or whole pattern sources | `npx_bm_disabled_patterns` |
| Post Types | Restrict blocks for one post type only | `npx_bm_post_type_blocks` |

Settings can come from two places:

- **The settings page** — saved in the database and editable here.
- **Code** — PHP filters in a theme or plugin. These always win; the matching items are greyed out and locked on the settings page.

## Installation

1. Copy the `npx-block-manager` folder to `wp-content/plugins/`.
2. Activate **NPX Block Manager** on the Plugins screen.
3. Open **Settings → Block Manager**.

Requires WordPress 6.5+ and PHP 7.4+. No build step is needed.

## Blocks tab

Every registered block, grouped by category and sorted alphabetically. Click a block to disable it in all editors.

- **Bulk toggle** — the switch in a category heading (or in the sidebar list) toggles every block in that category.
- **Search** — filters the visible blocks.
- **Variations** — blocks such as `core/embed` list each variation (YouTube, X, …) as its own item, so one provider can be disabled on its own.
- **Reset** — re-enables everything you disabled here.
- **Locked items** — blocks disabled through the `npx_bm_disabled_blocks` filter are greyed out and cannot be changed.

A disabled block disappears from the inserter. Content that already uses it is not deleted, but the editor shows it as an unsupported block.

## Categories tab

Every block that is not disabled, with a dropdown to choose its inserter category.

- Changed blocks are highlighted ("Updated").
- Choosing a block's original category removes the override.
- **Reset** reverts all overrides (the page reloads).

## Patterns tab

Registered block patterns grouped by pattern category.

- **Per-pattern toggle** and **bulk toggle** per category.
- **Pattern sources** (top group) control whole sources at once:
  - **Core patterns** — patterns bundled with WordPress.
  - **Remote patterns** — patterns loaded from the WordPress.org pattern directory.
  - **Uncategorized patterns** — registered patterns that have no category.
- **Reset** re-enables everything.

On the settings page itself every pattern stays listed, so you can always re-enable it.

## Post Types tab

Block restrictions for one post type only. Disabled blocks are hidden from editors of that post type; other post types are unaffected.

- **Tabs** — one per post type. They hang from the header and stay in view while you scroll. With many post types the row scrolls sideways with ‹ › buttons, and long names are truncated (hover for the full name).
- **Which post types appear** — types that have a screen and use the block editor. Media, ACF/SCF internals, Contact Form 7, newsletter data and WordPress internals (patterns, templates, navigation) are left out.
- **Post types button** — opens a panel where you switch tabs on or off. Hidden post types keep the restrictions already saved for them. Turning everything on returns to the default (all shown, including post types added later).
- **Per-block and bulk toggles**, **Reset** (current post type) and **Reset all** (every post type).
- Blocks that are disabled globally are not listed here, because they are already unavailable.

## Controlling settings from code

Six filters let a theme or plugin set policy in code. Full signatures and examples are in [docs/HOOKS.md](./docs/HOOKS.md).

| Filter | Purpose |
|---|---|
| `npx_bm_disabled_blocks` | Disable blocks and variations |
| `npx_bm_block_categories` | Move blocks to another category |
| `npx_bm_disabled_patterns` | Disable patterns or pattern sources |
| `npx_bm_post_types` | Change which post types appear on the Post Types tab |
| `npx_bm_server_side_removal` | Turn off the server-side removal of disabled blocks (default on) |
| `npx_bm_user_role` | Capability required to use Block Manager (default `activate_plugins`) |

```php
add_filter( 'npx_bm_disabled_blocks', function ( $blocks ) {
	$blocks[] = 'core/verse';
	return $blocks;
} );
```

## Translations

All strings use the text domain `npx-block-manager`. The template is `languages/npx-block-manager.pot`; put translations in `languages/` (for example `npx-block-manager-de_DE.po` and `.mo`, plus a `.json` file for the JavaScript strings).

## Security

- Every REST route requires the `activate_plugins` capability (filterable) and a valid REST nonce.
- Request parameters are validated and sanitized per route; invalid input returns a 4xx error and nothing is stored.
- Output in the admin UI is escaped.

Details: [docs/REST-API.md](./docs/REST-API.md).

## Uninstalling

Deleting the plugin removes its options from the database, on every site of a multisite network. Settings made through filters in your own code are not affected.
