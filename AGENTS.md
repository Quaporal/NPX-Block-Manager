# AGENTS.md — start here

Orientation for anyone (human or AI agent) changing this plugin. Read this first; it links to the deeper docs.

## What this is

**NPX Block Manager** is a WordPress plugin (WP 6.5+, PHP 7.4+, no build step). A settings page at **Settings → Block Manager** has four tabs — Blocks, Categories, Patterns, Post Types — that control the block editor:

- hide blocks (globally or per post type),
- move blocks to another inserter category,
- hide patterns (individually, or whole sources),
- choose which post types get a restrictions tab.

Settings live in six `wp_options` rows (five settings plus a schema version) and can also be forced from code with PHP filters (those win over the UI and show up as locked "filtered" items).

## Map of the docs

| Need | Read |
|---|---|
| How the pieces fit, why they are built this way, known limits | [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) |
| Options, data shapes, the `npx_bm_localize` object, name formats | [docs/DATA-MODEL.md](./docs/DATA-MODEL.md) |
| REST endpoints, arguments, responses, errors | [docs/REST-API.md](./docs/REST-API.md) |
| Filters, constants and the WordPress hooks the plugin uses | [docs/HOOKS.md](./docs/HOOKS.md) |
| What the plugin does, from a user's point of view | [DOCUMENTATION.md](./DOCUMENTATION.md) |
| History of changes | [CHANGELOG.md](./CHANGELOG.md) |

## Repository map

```
block-manager.php            Plugin header, constants, class autoloader, bootstrap (plugins_loaded → NPX_Block_Manager::instance())
uninstall.php                Deletes the 6 options (every site on multisite)
classes/                     All PHP classes, one per file, autoloaded: class-npx-<name>.php
  class-npx-block-manager.php   Main singleton: hooks, text domain, editor script, REST controller list
  class-npx-bm-admin.php        Settings page: menu, assets, localized data
  class-npx-bm-name-list.php    Base for list settings (blocks, patterns): option + filter, save(), reset()
  class-npx-bm-blocks.php / -patterns.php / -categories.php / -post-types.php   The settings data
  class-npx-bm-upgrader.php     Schema version + migrations
  class-npx-bm-rest-*.php       REST controllers (base, name-list base, blocks, patterns, categories, bulk, post types)
assets/js/admin/             Settings-page UI, build-free, several files sharing `window.npxBm`:
  core.js  blocks-data.js  ui.js  name-list-tab.js  post-types-tabbar.js  post-types-panel.js  tab-*.js  app.js
assets/js/block-manager.js   Runs inside the block editor: unregisters blocks, remaps categories
assets/css/block-manager-admin.css Settings-page styles (prefix .npx-bm-)
languages/                   .pot template (and translations)
docs/                        Architecture, data model, REST, hooks
```

## Commands

```bash
composer install && npm install   # once

composer lint                      # PHP: WordPress Coding Standards (phpcs)
composer lint:fix                  # PHP: auto-fix (also normalizes line endings to LF)
npm run lint:js                    # JS: @wordpress/eslint-plugin
npm run lint:js:fix
composer make-pot                  # regenerate languages/npx-block-manager.pot
composer test                      # PHPUnit (needs a throwaway DB, see tests/README.md)
npm run check:version              # version is identical in all four places
npm run build:zip                  # dist/npx-block-manager-<version>.zip from committed files
```

Notes:

- The release zip is made with `git archive`; what stays out of it is listed in `.gitattributes` (`export-ignore`). Commit first. The version lives in `block-manager.php` (header and `NPX_BM_VERSION`), `readme.txt` and `package.json`; `check:version` fails if they differ.
- `vendor/bin/wp` is a shell wrapper. On Windows without `sh`, run the same command through PHP: `php vendor/wp-cli/wp-cli/php/boot-fs.php i18n make-pot . languages/npx-block-manager.pot --slug=npx-block-manager --domain=npx-block-manager --exclude=vendor,node_modules`.
- PHPUnit covers the PHP layer (settings classes, upgrader, REST). There are no JS or browser tests: verify the admin UI by hand (see "Verifying a change"). Add a PHPUnit test for any PHP behaviour you change (`tests/phpunit/test-*.php`).

## Conventions

**PHP**

- Prefix everything global with `npx_bm` / `NPX_BM` (see `phpcs.xml.dist`).
- **New class:** put it in `classes/class-npx-<name>.php`. The autoloader in `block-manager.php` maps `NPX_Foo_Bar` → `class-npx-foo-bar.php` (lower-case, underscores to hyphens); no `require_once` needed. Classes that add hooks in their constructor are instantiated in `NPX_Block_Manager::__construct()`.
- **Settings data:** reading never writes to the database. Writes go through `save()` (strips names a filter already covers) and `reset()` on the settings classes, and pass `autoload = false` unless the option is needed on every request (only the patterns option is).
- **Changing the shape of an option:** bump `NPX_BM_Upgrader::DB_VERSION` and add a `to_N()` step.
- **REST:** one controller class per resource extending `NPX_BM_REST_Controller` (`register_routes()` + `add_route()`); list it in `NPX_Block_Manager::REST_CONTROLLERS`. Handlers return `rest_ensure_response()` / `self::error()` (a `WP_Error`), never `wp_send_json()`.
- Every route declares `args` with type, enum or `validate_callback`. Names must pass `NPX_BM_REST_Controller::validate_item_name()` (see [REST-API](./docs/REST-API.md)).
- Short array syntax `[]` is allowed; Yoda conditions and the rest of WPCS are enforced.

**JavaScript (admin UI)**

- Plain ES5-style code (`var`, `function`), **no build step**: each file under `assets/js/admin/` is an IIFE that reads shared helpers from `window.npxBm` at the top and exports with `npxBm.name = name` at the bottom. Do not introduce a build step or ES modules without discussing it.
- **New file:** add it to `NPX_BM_Admin::get_scripts()` with its dependencies (handle => [ file, deps ]). Every file needs `wp_set_script_translations()`, which that method does for you.
- **New tab:** create `tab-<name>.js`, end it with `npxBm.tabs[ '<name>' ] = renderXTab;`, add its handle to the `npx-bm-app` dependencies, and add the tab in PHP (`get_active_tab()`, the nav in `page_callback()`, and the loader text in `app.js`).
- Use the shared builders: `buildHeader()`, `createResetButton()`, `buildSidebar()`, `renderBlockGroup()` (all in `ui.js`) instead of hand-rolling markup. A Blocks/Patterns style tab (names grouped by category with toggles) should reuse `renderNameListTab()` from `name-list-tab.js` rather than copy a tab file.
- Change an item's or category switch's on/off state with `setItemOff()` / `setBulkSwitch()` (`ui.js`), never by toggling the class alone, so `aria-checked` stays correct. Inside a `<button>` use only `<span>`s.
- DOM is built with the `el( tag, attrs, children )` helper. A **string** child is set as `innerHTML`, so escape untrusted text with `escHtml()` or use `textContent`.
- REST calls go through `apiFetch( path, data )`, which resolves to `{ success: false, msg }` on HTTP errors, so handlers must check `data.success`.
- Show user feedback with `notify( msg, success )`; use `networkError()` in `.catch()`.
- Server state is held in local arrays/Sets per tab and updated from the server's response. Post Types is the exception: it updates optimistically and reverts on failure.

**Internationalization**

- Text domain `npx-block-manager`, passed as a **string literal** in every call (`__( 'Text', 'npx-block-manager' )`). A variable domain makes the `.pot` extractor skip the string.
- PHP: `__()`, `esc_html__()`. JS: `wp.i18n.__()` / `sprintf()` (aliased at the top of each admin file that uses them).
- After adding or changing strings, run `composer make-pot`.

**CSS**

- Class names use the `npx-bm-` prefix. Layout notes that are easy to break are in [ARCHITECTURE.md](./docs/ARCHITECTURE.md#layout-notes).
- The stylesheet has no commented-out code. If you retire a style, delete it (git keeps history). The card states (`.disabled`, `.filtered`, `.loading`, hover/focus) and the Categories card rules live together under "Card states".

## Gotchas (things that already bit us)

1. **`el()` skips `null`, `undefined` and `false` attributes.** It used to write the string `"null"`, which made `disabled: null` disable the element. Pass `null` to leave an attribute off.
2. **The settings page boots the editor environment.** `NPX_BM_Admin::enqueue()` calls `do_action( 'enqueue_block_editor_assets' )` so `wp.blocks.getBlockTypes()` is populated, then dequeues this plugin's own `block-manager` editor script so blocks are not unregistered on the settings page.
3. **Pattern restrictions are skipped on the settings page** (`NPX_BM_Patterns::is_settings_page()`), otherwise disabled patterns would vanish from the list and could not be re-enabled.
4. **Variation names are compound strings**: `variation;core/embed;youtube`. The editor script checks for the `variation;` prefix, not a substring.
5. **Hidden post types keep their restrictions.** The visibility panel only controls which tabs are shown; saved restrictions still apply in the editor.
6. **Blocks are removed twice**: by unregistering them in JS on DOM ready (the only way to handle variations and JS-only blocks), and on the server by narrowing `allowed_block_types_all` (catches late registrations). The server layer only knows PHP-registered blocks, so JS-only blocks drop out of the inserter unless `npx_bm_server_side_removal` returns false.
7. **The Post Types tab bar hangs from the sticky header band.** The tabs are absolutely positioned children of `.npx-bm-block-header`; the content below reserves space with `.npx-bm-block-list-wrapper--post-types`. Changing the band height or the tab height means adjusting both.
8. **`.npx-bm-options > div` is styled as a flex row.** Any new direct child `div` (like the post types panel) must override it.
9. **Line endings are LF** (enforced by phpcs). Files created on Windows may be CRLF; run `composer lint:fix`.
10. **Do not recreate the old `api/` or `includes/` folders** or an export feature. `api/` was a byte-identical duplicate, `includes/` was replaced by REST controller classes, and export was removed deliberately.
11. **Class constants in the list classes are the contract.** `NPX_BM_Blocks` / `NPX_BM_Patterns` only declare `OPTION`, `FILTER` (and `AUTOLOAD`); the behaviour is in `NPX_BM_Name_List` and uses `static::`.
12. **`!important` rules and the CSS cascade.** `.npx-bm .offscreen` hides the category select labels; if you ever see "Update block category" text on the Categories tab, that rule was lost.

## Verifying a change

1. `composer lint`, `npm run lint:js` and `composer test` pass.
2. Load all four tabs: `…/wp-admin/options-general.php?page=block-manager` plus `&categories`, `&patterns`, `&post-types`. No console errors, no PHP notices.
3. Exercise what you touched. For REST changes, call the endpoint from the browser console with the page's nonce:
   ```js
   fetch( npx_bm_localize.root + 'npx_bm/toggle', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': npx_bm_localize.nonce },
     body: JSON.stringify( { block: 'npxtest/x', type: 'disable' } ),
   } ).then( r => r.json() ).then( console.log );
   ```
   Use throwaway names such as `npxtest/x` and put the state back afterwards.
4. For editor-side changes, open a post and check the block is gone from the inserter.

## Definition of done

- Lint passes; changed behaviour is verified as above.
- Docs updated: user-visible change → `DOCUMENTATION.md`; options or shapes → `docs/DATA-MODEL.md`; endpoint → `docs/REST-API.md`; filter/hook → `docs/HOOKS.md`; design change → `docs/ARCHITECTURE.md`.
- `languages/npx-block-manager.pot` regenerated if strings changed.
- `CHANGELOG.md` has an entry under **Unreleased**.
