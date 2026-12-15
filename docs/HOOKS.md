# Hooks, filters and constants

Everything a theme, plugin or developer can hook into, and every WordPress hook this plugin relies on. Related: [DATA-MODEL.md](./DATA-MODEL.md), [ARCHITECTURE.md](./ARCHITECTURE.md).

## Filters provided by the plugin

Filters take precedence over the settings page. Items they return are shown **locked** ("filtered") in the UI and cannot be changed there.

### `npx_bm_user_role`

Capability required for the settings page, its submenu and every REST route.

- **Default:** `'activate_plugins'`
- **Type:** `string`

```php
add_filter( 'npx_bm_user_role', function () {
	return 'edit_others_posts';
} );
```

### `npx_bm_server_side_removal`

Whether disabled blocks are also removed on the server (by narrowing `allowed_block_types_all`), in addition to the editor script. This catches blocks that register late. An allow-list only contains blocks registered in PHP, so a block registered **only in JavaScript** would not be insertable; return `false` to rely on the editor script alone.

- **Default:** `true`
- **Type:** `bool`

```php
add_filter( 'npx_bm_server_side_removal', '__return_false' );
```

### `npx_bm_disabled_blocks`

Disable blocks (and variations) from code.

- **Default:** `[]`
- **Type:** `string[]` — see name formats in [DATA-MODEL.md](./DATA-MODEL.md#2-name-formats)

```php
add_filter( 'npx_bm_disabled_blocks', function ( $blocks ) {
	$blocks[] = 'core/verse';
	$blocks[] = 'variation;core/embed;youtube';
	return $blocks;
} );
```

### `npx_bm_block_categories`

Move blocks to another inserter category from code.

- **Default:** `[]`
- **Type:** `array<{block: string, cat: string}>`

```php
add_filter( 'npx_bm_block_categories', function ( $overrides ) {
	$overrides[] = [ 'block' => 'core/image', 'cat' => 'design' ];
	return $overrides;
} );
```

### `npx_bm_disabled_patterns`

Disable patterns, or whole pattern sources, from code.

- **Default:** `[]`
- **Type:** `string[]`; accepts the virtual names `npx_bm/core-patterns`, `npx_bm/remote-patterns`, `npx_bm/uncategorized-patterns`

```php
add_filter( 'npx_bm_disabled_patterns', function ( $patterns ) {
	$patterns[] = 'core/query-standard-posts';
	$patterns[] = 'npx_bm/remote-patterns';
	return $patterns;
} );
```

### `npx_bm_post_types`

Adjust which post types are offered on the Post Types tab. Runs after the "has a block editor" test and the internal exclusions.

- **Default:** post types with a UI that use the block editor
- **Type:** `array<{name: string, label: string}>`

```php
add_filter( 'npx_bm_post_types', function ( $post_types ) {
	return array_filter( $post_types, fn( $pt ) => 'landing_page' !== $pt['name'] );
} );
```

## Constants (`block-manager.php`)

| Constant | Value / use |
|---|---|
| `NPX_BM_VERSION` | Plugin version (keep in sync with the header); script version for the editor script |
| `NPX_BM_BASENAME` | `plugin_basename( __FILE__ )`; plugin action links, text domain path |
| `NPX_BM_DIR_PATH` | Absolute path with trailing slash; used by the autoloader and asset paths |
| `NPX_BM_URL` | Plugin URL without trailing slash; asset URLs |
| `NPX_BM_OPTION`, `NPX_BM_CATEGORIES`, `NPX_BM_PATTERNS`, `NPX_BM_POST_TYPES`, `NPX_BM_VISIBLE_POST_TYPES` | Option names — see [DATA-MODEL.md](./DATA-MODEL.md#1-stored-options-wp_options) |

## WordPress hooks the plugin uses

| Hook | Where | Purpose |
|---|---|---|
| `plugins_loaded` (100) | `block-manager.php` | Boot `NPX_Block_Manager` |
| `init` | `NPX_Block_Manager` | Load the text domain |
| `enqueue_block_editor_assets` | `NPX_Block_Manager` | Enqueue `block-manager.js` and localize `npx_bm_editor` |
| `allowed_block_types_all` (100) | `NPX_Block_Manager` | Remove disabled blocks from the editor's allow-list |
| `admin_menu` | `NPX_BM_Admin` | Register **Settings → Block Manager** |
| `admin_enqueue_scripts` | `NPX_BM_Admin` | Settings page CSS/JS and `npx_bm_localize` |
| `plugin_action_links_{basename}` | `NPX_BM_Admin` | Blocks / Categories / Post Types shortcuts on the Plugins screen |
| `rest_api_init` | `NPX_Block_Manager` | Register every REST controller's routes |
| `admin_init` | `NPX_Block_Manager` | Run pending schema upgrades (`NPX_BM_Upgrader`) |
| `init` (9999) | `NPX_BM_Patterns` | Unregister disabled patterns |
| `after_setup_theme` | `NPX_BM_Patterns` | Remove core pattern support |
| `should_load_remote_block_patterns` | `NPX_BM_Patterns` | Stop loading remote patterns |

### Core hooks the plugin fires on purpose

`NPX_BM_Admin::enqueue()` calls `do_action( 'enqueue_block_editor_assets' )` and `do_action( 'enqueue_block_assets' )` on the settings page so that every plugin registers its editor scripts and blocks there (the UI lists blocks from the client registry). Code that hooks `enqueue_block_editor_assets` therefore also runs on this page; the plugin's own editor script is dequeued afterwards so nothing is unregistered there.

### Client-side hooks

`block-manager.js` adds a `blocks.registerBlockType` filter named `npx_bm/filter-blocks` (sets `category` and `npx_bm: true` on overridden blocks).
