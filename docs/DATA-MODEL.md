# Data model

Everything the plugin stores or passes between PHP and JavaScript. Related: [ARCHITECTURE.md](./ARCHITECTURE.md), [REST-API.md](./REST-API.md).

## 1. Stored options (`wp_options`)

Constants are defined in `block-manager.php`. All six are deleted by `uninstall.php` (on every site of a multisite network).

| Constant | Option name | Type | Autoload | Meaning |
|---|---|---|---|---|
| `NPX_BM_OPTION` | `npx_bm_disabled_blocks` | `string[]` | no | Globally disabled blocks and block variations |
| `NPX_BM_CATEGORIES` | `npx_bm_categories` | `array<{block: string, cat: string}>` | no | Block → category overrides |
| `NPX_BM_PATTERNS` | `npx_bm_disabled_patterns` | `string[]` | **yes** | Disabled patterns and virtual patterns (read on every request) |
| `NPX_BM_POST_TYPES` | `npx_bm_post_type_blocks` | `array<string, string[]>` | no | Post type slug → disabled block names |
| `NPX_BM_VISIBLE_POST_TYPES` | `npx_bm_visible_post_types` | `string[]` | no | Post type slugs that get a tab. **Absent = all manageable post types.** |
| (`NPX_BM_Upgrader::VERSION_OPTION`) | `npx_bm_db_version` | `int` | no | Installed schema version (see [ARCHITECTURE.md](./ARCHITECTURE.md#schema-upgrades-npx_bm_upgrader)) |

Examples:

```php
// npx_bm_disabled_blocks
[ 'core/verse', 'core/code', 'variation;core/embed;youtube' ]

// npx_bm_categories
[ [ 'block' => 'core/image', 'cat' => 'design' ] ]

// npx_bm_disabled_patterns
[ 'core/query-standard-posts', 'npx_bm/remote-patterns' ]

// npx_bm_post_type_blocks
[ 'post' => [ 'core/verse' ], 'page' => [ 'core/latest-posts' ] ]

// npx_bm_visible_post_types (only present once a selection was saved and it is not "everything")
[ 'post', 'page' ]
```

### Rules that always hold

- **Option vs. filter.** A name returned by the matching filter (`npx_bm_disabled_blocks`, `npx_bm_block_categories`, `npx_bm_disabled_patterns`) is *filtered*: always applied and locked in the UI. `save()` never stores such names, and the settings page hides them from the "disabled in the UI" list (`exclude_filtered()`), so a name is never counted twice. The effective list is `option ∪ filter` (`get_all_disabled()`, `NPX_BM_Categories::get_all()`).
- **Reads never write.** Only `save()`, `reset()` and the upgrader change options.
- **No duplicates, re-indexed lists.** Lists are saved with `array_values()`; the post type endpoint also de-duplicates.
- **Post type map is independent of visibility.** Hiding a post type's tab never deletes or disables its entry in `npx_bm_post_type_blocks`.
- **Selecting every manageable post type clears `npx_bm_visible_post_types`**, so post types registered later are shown automatically.

## 2. Name formats

| Kind | Format | Example | Validated by |
|---|---|---|---|
| Block | `namespace/slug` | `core/verse` | `NPX_BM_REST_Controller::validate_item_name()` |
| Block variation | `variation;<namespace/slug>;<variation>` | `variation;core/embed;youtube` | same |
| Pattern | `namespace/slug` | `core/query-standard-posts` | same |
| Virtual pattern | `npx_bm/<source>-patterns` | `npx_bm/core-patterns` | same |
| Post type | registered slug | `page` | `post_type_exists()` |

The accepted regex is: `^(?:variation;[A-Za-z0-9_-]+/[A-Za-z0-9_-]+;[A-Za-z0-9_.-]+|[A-Za-z0-9_-]+/[A-Za-z0-9_-]+)$`.

Variations exist only for `core/embed`, `core/paragraph` and `core/heading` (`VARIATION_BLOCKS` in the admin JS).

### Virtual patterns

Defined in `NPX_BM_Patterns::get_virtual_patterns()` and sent to the UI as `virtualPatterns`. They control sources, not single patterns:

| Name | Effect when disabled |
|---|---|
| `npx_bm/core-patterns` | `remove_theme_support( 'core-block-patterns' )` on `after_setup_theme` |
| `npx_bm/remote-patterns` | `should_load_remote_block_patterns` returns `false` |
| `npx_bm/uncategorized-patterns` | Every registered pattern without a category is unregistered on `init` |

`npx_bm/` is a reserved prefix for these.

## 3. `npx_bm_localize`

Global injected into the settings page by `NPX_BM_Admin::get_localized_data()` (`wp_localize_script` on the `npx-bm-core` script). Read once into `loc` at the top of `assets/js/admin/core.js` and shared as `npxBm.loc`.

| Key | Type | Meaning |
|---|---|---|
| `root` | string | REST root URL |
| `nonce` | string | `wp_rest` nonce, sent as `X-WP-Nonce` |
| `wpVersion` | string | WordPress version |
| `activeTab` | `'blocks' \| 'categories' \| 'patterns' \| 'post-types'` | Chosen server-side from the query string |
| `disabledBlocks` | `string[]` | Option value, with filtered names removed |
| `filteredBlocks` | `string[]` | Names forced by the `npx_bm_disabled_blocks` filter |
| `disabledBlocksAll` | `string[]` | Option ∪ filter |
| `blockCategories` | `{block, cat}[]` | Option value, with filtered blocks removed |
| `filteredCategories` | `{block, cat}[]` | From the `npx_bm_block_categories` filter |
| `filteredCategoriesAll` | `{block, cat}[]` | Option ∪ filter |
| `patterns` | `Record<string, PatternGroup>` | Registered patterns grouped by category slug (see below) |
| `virtualPatterns` | `{name, title, description}[]` | The three source switches |
| `disabledPatterns` | `string[]` | Option value, with filtered names removed |
| `filteredPatterns` | `string[]` | From the `npx_bm_disabled_patterns` filter |
| `disabledPatternsAll` | `string[]` | Option ∪ filter |
| `postTypes` | `{name, label, visible}[]` | Manageable post types, each flagged for tab visibility |
| `postTypeBlocks` | `Record<string, string[]>` | Post type → disabled blocks |

`PatternGroup`:

```js
{
  label: 'Query',          // display label (falls back to the slug)
  name: 'query',           // category name
  description: '',
  patterns: [ { name: 'core/query-standard-posts', title: 'Standard', categories: [ 'query' ], /* … registry fields */ } ]
}
```

Empty groups are removed. Patterns without a category are grouped under `uncategorized`; a pattern whose category is not registered gets a group created on the fly.

## 4. `npx_bm_editor`

Global injected into the **block editor** by `NPX_Block_Manager::enqueue_block_editor_assets()` and read by `block-manager.js`. The name is historical (inherited from the plugin this one grew from) and must stay in sync between PHP and JS.

| Key | Type | Meaning |
|---|---|---|
| `blocks` | `string[]` | Global disabled blocks ∪ disabled blocks of the post type being edited (de-duplicated) |
| `categories` | `{block, cat}[]` | All category overrides (option ∪ filter) |

## 5. Block objects in the admin JS

The settings page works with block type objects from `wp.blocks.getBlockTypes()`, filtered by `getVisibleBlocks()` (drops blocks with `supports.inserter === false`, `EXCLUDED_BLOCKS`, and optionally a given list). Two derived shapes are added on top:

- `applyFilteredCategories()` returns copies with `category` replaced and `originalCategory` set, for blocks overridden by a filter.
- `expandVariations()` inserts pseudo-blocks after their parent: `Object.assign( {}, variation, { name: 'variation;<parent>;<variation>', variation: parent.name, prefix: parent.title, category: parent.category } )`.

Patterns are turned into the same shape (`{ name, title, category, icon: null }`) so `renderBlockGroup()` can render blocks, patterns and virtual patterns alike.
