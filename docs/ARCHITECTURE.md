# Architecture

How NPX Block Manager is put together, and why. For quick orientation see [AGENTS.md](../AGENTS.md); for the shape of the stored data see [DATA-MODEL.md](./DATA-MODEL.md).

## 1. The big picture

There are two separate runtimes that share one set of settings:

```
┌──────────────────────────────┐        REST (npx_bm/*)        ┌───────────────────────┐
│  Settings page (admin)       │ ────────────────────────────► │  NPX_BM_REST_*        │
│  assets/js/admin/*.js        │ ◄──────────────────────────── │  validate → option    │
│  reads npx_bm_localize       │          JSON                 └──────────┬────────────┘
└──────────────────────────────┘                                          │ get/update_option
                                                                          ▼
┌──────────────────────────────┐   wp_localize_script         ┌───────────────────────┐
│  Block editor (post, site…)  │ ◄─────────────────────────── │  wp_options (5 rows)  │
│  block-manager.js            │   npx_bm_editor    │  + PHP filters (code) │
└──────────────────────────────┘                              └───────────────────────┘
                                                                          ▲
┌──────────────────────────────┐                                          │
│  Every request (PHP)         │ ─────────────────────────────────────────┘
│  NPX_BM_Patterns             │   unregisters patterns on `init`
└──────────────────────────────┘
```

- **Settings page** is a vanilla-JS app. PHP renders only a header and an empty `#app`; the JS draws everything.
- **REST endpoints** (namespace `npx_bm`) validate input and write the options. They return the new state so the UI can update without reloading.
- **Block editor** gets the *effective* settings (option + filters + current post type) and applies them client-side.
- **Patterns** are different: they are unregistered server-side on every request, because patterns are served from a PHP registry.

Two layers feed every setting: the **option** (edited in the UI) and the **filter** (set in code). The filter always wins and is shown as locked ("filtered") in the UI. See [HOOKS.md](./HOOKS.md).

## 2. Boot sequence

1. `block-manager.php` defines the constants, registers the class autoloader (`NPX_Foo_Bar` → `classes/class-npx-foo-bar.php`), and hooks `npx_bm_init` on `plugins_loaded` (priority 100).
2. `NPX_Block_Manager::instance()` hooks `init` (text domain), `admin_init` (`NPX_BM_Upgrader::maybe_upgrade`), `rest_api_init` (register every REST controller) and `enqueue_block_editor_assets`. Classes are loaded on first use.
3. It instantiates the two classes that add their own hooks: `NPX_BM_Admin` (admin menu, assets, action links) and `NPX_BM_Patterns` (pattern unregistration).
4. On `rest_api_init`, each class in `NPX_Block_Manager::REST_CONTROLLERS` registers its routes.

## 3. PHP layer

| File | Responsibility |
|---|---|
| `class-npx-block-manager.php` | Singleton; hooks; text domain; enqueues the **editor** script and localizes `npx_bm_editor`; `has_access()` permission callback; the list of REST controllers |
| `class-npx-bm-admin.php` | Settings page: submenu, asset enqueue (`get_scripts()`), page shell HTML, active tab detection, `npx_bm_localize` (`get_localized_data()`) |
| `class-npx-bm-name-list.php` | Abstract base for list settings: `get_disabled()`, `get_filtered()`, `get_all_disabled()`, `exclude_filtered()`, `save()`, `reset()` |
| `class-npx-bm-blocks.php`, `class-npx-bm-patterns.php` | Subclasses that only name their option and filter. Patterns also own the unregistration hooks and the virtual patterns |
| `class-npx-bm-categories.php` | Category overrides (`{ block, cat }`): same idea, own `save()` / `exclude_filtered()` |
| `class-npx-bm-post-types.php` | Per-post-type disabled blocks; which post types are manageable and visible |
| `class-npx-bm-upgrader.php` | Schema version (`npx_bm_db_version`) and migrations |
| `class-npx-bm-rest-controller.php` | Abstract REST base: `add_route()`, argument builders, validators, `error()` |
| `class-npx-bm-rest-name-list-controller.php` | Shared toggle + reset endpoints for blocks and patterns |
| `class-npx-bm-rest-blocks.php`, `-patterns.php`, `-categories.php`, `-bulk.php`, `-post-types.php` | One controller per resource |

### Settings page assets (`NPX_BM_Admin::enqueue`)

Only runs on `settings_page_block-manager`. It has to make `wp.blocks.getBlockTypes()` return every block, because the UI lists blocks from the client registry:

1. Sets block categories on `wp-blocks` (`wp.blocks.setCategories`).
2. Fires `enqueue_block_editor_assets` and `enqueue_block_assets` so other plugins' editor scripts register their blocks, then dequeues this plugin's own `block-manager` script.
3. Bootstraps server-side block definitions (`unstable__bootstrapServerSideBlockDefinitions`).
4. Enqueues each registered block type's `editor_script`.
5. Enqueues the admin CSS and the admin scripts (versioned by file mtime, with translations registered for each) and localizes `npx_bm_localize` on the first script, `npx-bm-core` (see [DATA-MODEL.md](./DATA-MODEL.md#3-npx_bm_localize)).

Building `npx_bm_localize` never writes to the database: `exclude_filtered()` removes names a filter already covers from the *displayed* list only. The stored option is kept clean at write time, because `save()` drops those names.

### Settings storage (`NPX_BM_Name_List`)

`NPX_BM_Blocks` and `NPX_BM_Patterns` are two-constant subclasses (`OPTION`, `FILTER`, optionally `AUTOLOAD`); everything else is inherited and uses `static::`. Reads merge the option and the filter; `save()` removes filtered names and duplicates, then `update_option( …, autoload )`. Options that are only read in the admin or the editor are saved with `autoload = false`; the patterns option is autoloaded because `NPX_BM_Patterns` reads it on every request.

### Schema upgrades (`NPX_BM_Upgrader`)

On `admin_init`, if `npx_bm_db_version` is lower than `NPX_BM_Upgrader::DB_VERSION`, the pending `to_N()` steps run once and the version is stored. Step 1 turned autoload off for the four options that are not needed on every request. To change the shape of an option: bump `DB_VERSION` and add a step.

### Patterns on every request (`NPX_BM_Patterns`)

- `init` (priority **9999**, so patterns registered by themes and plugins at the default priority are already there): unregisters every pattern in the disabled list, and, if the virtual `npx_bm/uncategorized-patterns` is disabled, every registered pattern with no categories.
- `after_setup_theme`: `remove_theme_support( 'core-block-patterns' )` when `npx_bm/core-patterns` is disabled.
- At construction: `should_load_remote_block_patterns` → `__return_false` when `npx_bm/remote-patterns` is disabled.
- All three are skipped when the current request is the settings page, so every pattern can still be listed and re-enabled.

## 4. REST layer

See [REST-API.md](./REST-API.md) for every route. Shared design:

- One controller class per resource, extending `NPX_BM_REST_Controller`. Blocks and patterns share `NPX_BM_REST_Name_List_Controller` because their toggle/reset logic is identical; a subclass only supplies the list class, the parameter name, the response key and translated messages.
- Permission: `NPX_Block_Manager::has_access()` → `current_user_can( apply_filters( 'npx_bm_user_role', 'activate_plugins' ) )`.
- Input is declared in the route's `args` (type, enum, `validate_callback`, `sanitize_callback`), so handlers receive clean values via `$request['name']`.
- Handlers read the current list, change it, store it through the settings class's `save()`, and return the stored list. The UI replaces its local copy with that list.
- Errors are `WP_Error` with an HTTP status and a `message`; the admin JS shows the message.

## 5. Admin JavaScript (`assets/js/admin/`)

No build step. Eight to ten small files, each an IIFE that reads the helpers it needs from the shared namespace `window.npxBm` at the top and publishes its own at the bottom (`npxBm.name = name`). They are enqueued separately, in dependency order, by `NPX_BM_Admin::get_scripts()`:

| File | Contents | Depends on |
|---|---|---|
| `core.js` | Data shape typedefs, `loc` (`npx_bm_localize`), `EXCLUDED_BLOCKS`, `VARIATION_BLOCKS`, `escHtml`, `el`, `apiFetch`, `resetButtonHtml`, `notify`, `networkError`, `createNotificationList`, `showPageLoader`; creates `npxBm.tabs` | WordPress scripts |
| `blocks-data.js` | `renderIcon`, `getVisibleBlocks`, `expandVariations`, `getSortedCategories`, `groupByCategory`, `applyFilteredCategories` | core |
| `ui.js` | `updateCategoryHeading`, `setItemOff`, `setBulkSwitch` (keep `.disabled` and `aria-checked` in sync), `buildSidebar` (legend counters, search, table of contents, help box), `renderBlockGroup` (a category card of toggle switches), `handleSearch`, `createResetButton`, `buildHeader` | core, blocks-data |
| `post-types-tabbar.js` | `createPostTypeTabBar()`: the hanging, scrollable tab bar | core |
| `post-types-panel.js` | `createVisibilityPanel()`: the "Post types" button and its panel | core |
| `name-list-tab.js` | `renderNameListTab( container, config )`: the shared Blocks/Patterns renderer (header, Reset, sidebar, groups, toggle, bulk) | ui |
| `tab-blocks.js`, `tab-patterns.js` | Build the config (data, endpoints, translated messages) for `renderNameListTab` | name-list-tab |
| `tab-categories.js`, `tab-post-types.js` | Own renderers (a select per block; per-post-type optimistic state) | ui (+ tab bar and panel for post types) |
| `app.js` | Entry point: reads `npx_bm_localize.activeTab`, shows the loader, calls the registered renderer | all tabs |

Blocks and Patterns are the same screen with different data, so they share `renderNameListTab()`; a tab only passes a config (see the `NameListConfig` typedef in `name-list-tab.js`). Categories and Post Types have their own renderers but use the same shared builders: `createResetButton()` and `buildHeader()` → `buildSidebar` → `onToggle` / `onBulk` (call REST, then update local state and the DOM) → `renderBlockGroup` → append.

- The **Blocks** tab expands variations of `core/embed`, `core/paragraph`, `core/heading` into separate items named `variation;<block>;<variation>`.
- The **Categories** tab is a flat list with a `<select>` per block. Choosing a block's original category sends `remove`; anything else sends `add`.
- The **Patterns** tab shows a "Pattern sources" group first (virtual patterns from PHP), then one group per pattern category. Patterns and virtual patterns share the `npx_bm/pattern` endpoint.
- The **Post Types** tab keeps a `Set` of disabled block names per post type, updates optimistically, and sends the full list on every change. The tab bar and visibility panel are separate modules it composes.

### Layout notes

- `.npx-bm-block-header` is the white band under the dark nav. It is `position: sticky` (below the WP admin bar) and is the positioning context for the post type tabs.
- The post type tabs (`#npx-bm-pt-tabs-wrap`) are `position: absolute; top: 100%` inside the band. Each tab's top edge is clipped (`clip-path`) so no border or shadow paints over the band. The scroll area has 12px side / 14px bottom padding so the active tab's shadow is not cut off.
- Content under the tabs reserves room with `.npx-bm-block-list-wrapper--post-types` (extra top padding) and a larger sticky offset for the sidebar. If the tab height changes, change both.
- The ‹ › arrows toggle through `has-prev` / `has-next` classes on the wrapper; the edge fades are CSS masks on the scroll area.

## 6. Editor script (`assets/js/block-manager.js`)

Loaded in every block editor screen (post, site editor, widgets) with the dependency matching the screen. It receives `npx_bm_editor = { blocks, categories }`:

- `categories`: a `blocks.registerBlockType` filter sets `settings.category` for overridden blocks.
- `blocks`: on DOM ready, for each name → `unregisterBlockVariation( block, variation )` for `variation;…` names, otherwise `unregisterBlockType( name )`. `core/paragraph` is never unregistered.

`blocks` is the union of the global disabled blocks and the disabled blocks of the post type being edited (`NPX_Block_Manager::get_disabled_blocks()`, using the current screen). The site editor and widgets screens have no post type, so only global rules apply there.

The same list is also applied on the server: `NPX_Block_Manager::filter_allowed_block_types()` (on `allowed_block_types_all`, priority 100) removes the disabled blocks from the editor's allow-list. That catches blocks that register after the script has run. It skips `core/paragraph` and variations.

## 7. Design decisions

**Remove blocks in both JS and PHP.** The settings page lists blocks from the client registry, so JS-only blocks can be managed, and unregistering in JS also hides blocks from every inserter path. The PHP allow-list (`allowed_block_types_all`) adds protection against late-registered blocks. Trade-offs: variations can only be removed in JS; and an allow-list only contains blocks registered in PHP, so a block registered *only* in JavaScript is not insertable while the PHP layer is on (turn it off with the `npx_bm_server_side_removal` filter). Existing content that uses a removed block shows as unsupported.

**Two layers (option + filter), filter wins.** Lets a theme lock policy in code while admins still manage the rest in the UI. Filtered items are shown but locked, and are stripped from the option so the same name is never stored twice.

**Virtual patterns (`npx_bm/*-patterns`).** "Core", "remote" and "uncategorized" are sources, not registered patterns. Reusing the pattern option and endpoint avoids a fourth option and a fourth endpoint, at the cost of a reserved `npx_bm/` namespace.

**Variations as compound names.** A single string key (`variation;core/embed;youtube`) lets variations share the blocks option, endpoints and UI with real blocks.

**Post type save sends the whole list.** The client holds the full state and the endpoint is idempotent, so the last write always equals what the user sees and there is no diff protocol to get wrong.

**Hidden post types keep their rules.** Visibility is a UI preference; enforcement stays tied to stored restrictions, so hiding a tab can never silently loosen a policy.

**Post types come from `use_block_editor_for_post_type()`.** It is WordPress's own "does this type load the block editor" test, so Media, ACF internals and plugin data types drop out automatically. WordPress internals that do use the editor (patterns, templates, navigation) are excluded explicitly.

**No build step.** Keeps the plugin trivially deployable and debuggable. The admin UI is split into small files that share one `window.npxBm` namespace and are enqueued in dependency order, instead of one large script or ES modules.

**Reads never write.** Cleaning names that a filter now covers happens in `save()`, and the page only hides them from the displayed list. A page view cannot change the database.

**Options are not autoloaded unless needed.** Only the patterns option is read on every request.

**Export-to-PHP was removed.** It generated `allowed_block_types_all` code that behaved differently from the live plugin, and the use case (keeping rules after uninstalling) did not justify the surface.

## 8. Known limitations and ideas

- Variations are removed only by the editor script, so a variation registered after DOM ready is not removed. Blocks registered late are covered by the PHP allow-list.
- Blocks registered only in JavaScript are not insertable while server-side removal is on (see the design decisions).
- The Categories and Post Types tabs keep their own toggle/optimistic-update handling; only Blocks and Patterns share `renderNameListTab()`.
- No JavaScript or browser tests; the PHP layer has PHPUnit tests (`tests/`).
