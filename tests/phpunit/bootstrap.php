<?php
/**
 * PHPUnit bootstrap: loads the WordPress test suite and this plugin.
 *
 * The suite EMPTIES the database named in the environment, so point
 * NPX_BM_TEST_DB_NAME at a throwaway database, never a real site.
 * See tests/README.md.
 *
 * @package npx-block-manager
 */

$npx_bm_root = dirname( __DIR__, 2 );

// These constants are defined by the WordPress test suite, not by this plugin.
// phpcs:disable WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedConstantFound
$npx_bm_tests_dir = getenv( 'WP_TESTS_DIR' );
if ( ! $npx_bm_tests_dir ) {
	$npx_bm_tests_dir = $npx_bm_root . '/vendor/wp-phpunit/wp-phpunit';
}

if ( ! file_exists( $npx_bm_tests_dir . '/includes/functions.php' ) ) {
	fwrite( STDERR, "WordPress test suite not found in {$npx_bm_tests_dir}. Run `composer install`.\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fwrite
	exit( 1 );
}

define( 'WP_TESTS_PHPUNIT_POLYFILLS_PATH', $npx_bm_root . '/vendor/yoast/phpunit-polyfills' );
define( 'WP_TESTS_CONFIG_FILE_PATH', __DIR__ . '/wp-tests-config.php' );

require_once $npx_bm_tests_dir . '/includes/functions.php';

tests_add_filter(
	'muplugins_loaded',
	static function () use ( $npx_bm_root ) {
		require $npx_bm_root . '/block-manager.php';
	}
);

require $npx_bm_tests_dir . '/includes/bootstrap.php';
