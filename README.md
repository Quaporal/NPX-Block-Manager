# NPX Block Manager

A WordPress plugin that gives administrators control over the block editor: disable blocks, move blocks between inserter categories, hide block patterns, and restrict blocks per post type.

Full reference: [DOCUMENTATION.md](./DOCUMENTATION.md) (user guide). Contributing or changing code? Start with [AGENTS.md](./AGENTS.md); technical docs are in [docs/](./docs) ([architecture](./docs/ARCHITECTURE.md), [data model](./docs/DATA-MODEL.md), [REST API](./docs/REST-API.md), [hooks](./docs/HOOKS.md)) and changes are tracked in [CHANGELOG.md](./CHANGELOG.md).

## Features

- **Blocks** – turn blocks (and variations such as `core/embed` providers) on or off globally.
- **Categories** – reassign blocks to a different inserter category.
- **Patterns** – hide individual patterns, or whole sources (core, remote, uncategorized).
- **Post Types** – restrict blocks for one post type only. Tabs scroll for sites with many post types, and a panel chooses which post types get a tab.
- **Code-level overrides** – the `npx_bm_disabled_blocks`, `npx_bm_block_categories`, `npx_bm_disabled_patterns`, `npx_bm_post_types`, `npx_bm_server_side_removal` and `npx_bm_user_role` filters let a theme or plugin lock settings in code.

## Requirements

- WordPress 6.5 or later
- PHP 7.4 or later

## Installation

1. Copy the `npx-block-manager` folder to `wp-content/plugins/`.
2. Activate **NPX Block Manager** on the Plugins screen.
3. Open **Settings → Block Manager**.

The plugin has no build step; the admin and editor scripts are plain JavaScript.

## Translations

All strings are translatable with the `npx-block-manager` text domain. The template is `languages/npx-block-manager.pot`; put translations in `languages/` (for example `npx-block-manager-de_DE.po`, `.mo`, and `.json` for the JavaScript strings).

## Development

Requires [Composer](https://getcomposer.org/) and [Node.js](https://nodejs.org/).

```bash
composer install
npm install
```

| Task | Command |
|---|---|
| PHP coding standards (WordPress) | `composer lint` |
| Fix PHP violations automatically | `composer lint:fix` |
| JavaScript lint (WordPress ESLint) | `npm run lint:js` |
| Fix JavaScript violations automatically | `npm run lint:js:fix` |
| Regenerate the translation template | `composer make-pot` |

Run `composer lint` and `npm run lint:js` before committing. Configuration lives in `phpcs.xml.dist` and `eslint.config.js`.

## Uninstalling

Deleting the plugin removes its six options from the database (on every site of a multisite network). Settings stored in code through the filters above are not affected.

## License

GPL-3.0-or-later. See [LICENSE](./LICENSE).
