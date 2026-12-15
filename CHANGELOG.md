# Changelog

All notable changes to NPX Block Manager. Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- **Server-side block removal:** disabled blocks (global and per post type) are also removed from the editor's allowed block types (`allowed_block_types_all`), so blocks that register after the page loads are removed too. Turn it off with the new `npx_bm_server_side_removal` filter; note that blocks registered only in JavaScript are not insertable while it is on.
- **Patterns:** a "Pattern sources" group with three switches — core, remote and uncategorized patterns. Uncategorized patterns are now actually unregistered (previously they were only hidden from the list and could not be re-enabled).
- **Post Types:**
  - Tabs hang from the sticky header band and form a single scrollable row with ‹ › arrows, truncated long names and the active tab scrolled into view.
  - A **Post types** panel chooses which post types get a tab (new option `npx_bm_visible_post_types`, route `post_types_visible`, filter `npx_bm_post_types`).
  - **Reset all** clears every post type (`post_type_reset` with `all: true`).
  - The list of post types now comes from `use_block_editor_for_post_type()`, so Media, ACF/SCF internals and similar types never appear.
- **REST:** typed and validated arguments on every route, proper HTTP status codes, shared validators on `NPX_BM_REST_Controller`.
- **Internationalization:** text domain `npx-block-manager` for PHP and JS (`wp-i18n`), `languages/npx-block-manager.pot`.
- **Tooling:** WordPress Coding Standards (`phpcs.xml.dist`, `composer lint`), `@wordpress/eslint-plugin` (`npm run lint:js`), `composer make-pot`.
- **Tests and CI:** PHPUnit suite for the settings classes, upgrader and REST endpoints (`composer test`, see `tests/README.md`); GitHub Actions workflow running lint, the version check and tests on PHP 7.4 and 8.3.
- **Release:** `npm run check:version` (version identical in the plugin header, `NPX_BM_VERSION`, `readme.txt` and `package.json`) and `npm run build:zip` (zip from committed files, exclusions in `.gitattributes`).
- **Docs:** `AGENTS.md`, `docs/` (architecture, data model, REST API, hooks), `README.md`, `readme.txt`, this changelog.
- Plugin header: Plugin URI, Author, Author URI, `Requires at least: 6.5`, `Requires PHP: 7.4`, Text Domain, Domain Path, license (GPL-3.0-or-later).
- Multisite-aware `uninstall.php`.

### Changed

- **Structure:**
  - PHP classes are autoloaded (`NPX_Foo_Bar` → `classes/class-npx-foo-bar.php`); no `require_once` list.
  - The function-based `includes/*.php` REST handlers are now controller classes (`NPX_BM_REST_*`) on a shared base class; blocks and patterns share one name-list controller.
  - Blocks and patterns settings share `NPX_BM_Name_List`, so each is only an option name and a filter name.
  - `NPX_BM_Admin::enqueue()` is split into `get_scripts()`, `enqueue_assets()` and `get_localized_data()`.
- **Admin JS:** the 1,750-line `block-manager-admin.js` is split into small build-free files under `assets/js/admin/` sharing `window.npxBm` (core, blocks-data, ui, post-types tab bar and panel, one file per tab, app). Every tab uses shared `buildHeader()` and `createResetButton()`. The Blocks and Patterns tabs share one renderer (`renderNameListTab()` in `name-list-tab.js`) and only supply a config.
- **Accessibility:** item cards and category switches are `role="switch"` with `aria-checked`, locked items are `aria-disabled`, and the markup inside buttons is phrasing content (no `div`/`p` in a `button`). Category switches are labelled with the category name.
- The editor script's localized global is renamed from `gutenberg_block_manager` to `npx_bm_editor` (matches `npx_bm_localize`; only the plugin's own script reads it).
- **Database:**
  - Reading settings never writes. Names covered by a filter are cleaned in `save()` and hidden from the displayed list with `exclude_filtered()` (replaces `remove_duplicates()`, which wrote on every page view).
  - The blocks, categories, post type and visibility options are no longer autoloaded (only the patterns option is read on every request). A one-time migration applies this to existing sites.
  - New `npx_bm_db_version` option and `NPX_BM_Upgrader` for future migrations.
- **CSS:** removed about 870 lines of commented-out legacy styles and the unused `wpg-btn` class.
- Class files renamed to `class-npx-bm-*.php`; the main class moved to `classes/class-npx-block-manager.php`. `block-manager.php` is now only the header, constants and bootstrap.
- REST handlers return `WP_REST_Response` / `WP_Error` instead of `wp_send_json()`, and messages no longer contain HTML.
- The settings page passes the active tab from PHP (`activeTab`) instead of the JS guessing from the URL.
- Admin UI: toast titles show block/pattern titles; failed requests show the server message and revert optimistic changes.
- Patterns are unregistered at `init` priority 9999 so late-registered patterns are caught.
- Brand name unified to "NPX Block Manager".

### Removed

- **Export** (REST route, modal, buttons, "Export All" action link).
- The `api/` folder, a byte-identical unused copy of `includes/`.
- Leftover debug previews (a fake toast stack and loader shown on every page load) and their CSS.
- The editor-side pattern filter, which had no effect (patterns are not blocks).

### Fixed

- **Reset buttons** now show a spinning icon and ignore repeat clicks while the request runs (the `spin` class previously had no CSS); the busy handling is one shared helper, `withSpin()`.
- **Disabled and locked cards looked identical to enabled ones.** The card states (greyed disabled cards, yellow locked cards, hover and keyboard focus, loading overlay) lived only inside a commented-out block of the stylesheet and are live again.
- **Categories tab:** the "Update block category" label was visible on every card, and the dropdown band at the bottom of each card was missing; both are fixed. Buttons show a pointer cursor again.
- Pattern de-duplication overwrote the disabled-**blocks** option when a pattern was in both the option and the filter.
- `el()` wrote `"null"` into null attributes, which disabled every `disabled: null` element — all category dropdowns and the Reset buttons.
- Tab detection by URL substring (a domain containing "patterns" opened the Patterns tab).
- Editor script treated any block name containing "variation" as a variation.
- `get_block_categories()` was called with `null` on the settings page.
- A pattern in an unregistered category produced a group without a label.
- Missing `isset` guard when removing duplicate category overrides.

## [1.0.0]

- Initial import: Blocks, Categories, Patterns and Post Types tabs; code-level filters; export.
