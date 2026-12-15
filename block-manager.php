<?php
/**
 * Plugin Name:       NPX Block Manager
 * Plugin URI:        https://github.com/Quaporal/NPX-Block-Manager
 * Description:       Manage WordPress blocks, categories, patterns, and per-post-type block restrictions.
 * Version:           1.0.0
 * Requires at least: 6.5
 * Requires PHP:      7.4
 * Author:            Quaporal
 * Author URI:        https://github.com/Quaporal
 * License:           GPL-3.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-3.0.html
 * Text Domain:       npx-block-manager
 * Domain Path:       /languages
 *
 * @package npx-block-manager
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'NPX_BM_VERSION', '1.0.0' );
define( 'NPX_BM_BASENAME', plugin_basename( __FILE__ ) );
define( 'NPX_BM_DIR_PATH', plugin_dir_path( __FILE__ ) );
define( 'NPX_BM_URL', plugins_url( '', __FILE__ ) );
define( 'NPX_BM_OPTION', 'npx_bm_disabled_blocks' );
define( 'NPX_BM_CATEGORIES', 'npx_bm_categories' );
define( 'NPX_BM_PATTERNS', 'npx_bm_disabled_patterns' );
define( 'NPX_BM_POST_TYPES', 'npx_bm_post_type_blocks' );
define( 'NPX_BM_VISIBLE_POST_TYPES', 'npx_bm_visible_post_types' );

require_once NPX_BM_DIR_PATH . 'classes/class-npx-block-manager.php';

/**
 * Load plugin classes on demand.
 *
 * `NPX_Foo_Bar` lives in `classes/class-npx-foo-bar.php`: lower-case, underscores
 * become hyphens, prefixed with `class-`.
 *
 * @since 1.1
 * @param string $class_name Class being loaded.
 */
function npx_bm_autoload( $class_name ) {
	if ( 0 !== strpos( $class_name, 'NPX_' ) ) {
		return;
	}

	$file = NPX_BM_DIR_PATH . 'classes/class-' . strtolower( str_replace( '_', '-', $class_name ) ) . '.php';

	if ( is_readable( $file ) ) {
		require_once $file;
	}
}
spl_autoload_register( 'npx_bm_autoload' );

/**
 * Boot the plugin after all plugins are loaded.
 *
 * WordPress enforces the `Requires at least` / `Requires PHP` headers, so no
 * manual version check is needed here.
 *
 * @since 1.0
 */
function npx_bm_init() {
	NPX_Block_Manager::instance();
}
add_action( 'plugins_loaded', 'npx_bm_init', 100 );
