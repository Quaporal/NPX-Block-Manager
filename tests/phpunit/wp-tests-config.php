<?php
/**
 * Configuration for the WordPress test suite. Values come from the environment.
 *
 * @package npx-block-manager
 */

// phpcs:disable WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedConstantFound

$npx_bm_core = getenv( 'WP_CORE_DIR' );
if ( ! $npx_bm_core ) {
	$npx_bm_core = dirname( __DIR__, 2 ) . '/vendor/roots/wordpress-no-content';
}

define( 'ABSPATH', rtrim( str_replace( '\\', '/', $npx_bm_core ), '/' ) . '/' );

define( 'DB_NAME', getenv( 'NPX_BM_TEST_DB_NAME' ) ? getenv( 'NPX_BM_TEST_DB_NAME' ) : 'npx_bm_tests' );
define( 'DB_USER', false !== getenv( 'NPX_BM_TEST_DB_USER' ) ? getenv( 'NPX_BM_TEST_DB_USER' ) : 'root' );
define( 'DB_PASSWORD', false !== getenv( 'NPX_BM_TEST_DB_PASSWORD' ) ? getenv( 'NPX_BM_TEST_DB_PASSWORD' ) : '' );
define( 'DB_HOST', getenv( 'NPX_BM_TEST_DB_HOST' ) ? getenv( 'NPX_BM_TEST_DB_HOST' ) : '127.0.0.1' );
define( 'DB_CHARSET', 'utf8mb4' );
define( 'DB_COLLATE', '' );

$table_prefix = 'wptests_'; // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited

define( 'WP_TESTS_DOMAIN', 'example.org' );
define( 'WP_TESTS_EMAIL', 'admin@example.org' );
define( 'WP_TESTS_TITLE', 'Test Blog' );
define( 'WP_PHP_BINARY', 'php' );
define( 'WPLANG', '' );
define( 'WP_DEBUG', true );
