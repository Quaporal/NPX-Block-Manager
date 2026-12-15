<?php
/**
 * Database schema upgrades.
 *
 * @package npx-block-manager
 */

/**
 * Keeps the stored options in the shape the current code expects.
 *
 * The installed schema version lives in the `npx_bm_db_version` option. To
 * change the shape of an option: bump DB_VERSION, add a `to_N()` step and call
 * it from maybe_upgrade(). Steps run in order, once, on the next admin request.
 *
 * @since 1.1
 */
class NPX_BM_Upgrader {

	/**
	 * Option that stores the installed schema version.
	 *
	 * @var string
	 */
	const VERSION_OPTION = 'npx_bm_db_version';

	/**
	 * Schema version the current code expects.
	 *
	 * @var int
	 */
	const DB_VERSION = 1;

	/**
	 * Run any pending upgrade steps. Hooked to `admin_init`.
	 *
	 * @since 1.1
	 */
	public static function maybe_upgrade() {
		$installed = (int) get_option( self::VERSION_OPTION, 0 );

		if ( $installed >= self::DB_VERSION ) {
			return;
		}

		if ( $installed < 1 ) {
			self::to_1();
		}

		update_option( self::VERSION_OPTION, self::DB_VERSION, false );
	}

	/**
	 * Version 1: stop autoloading options that are only read in the admin or
	 * the block editor. Only the patterns option is needed on every request.
	 *
	 * @since 1.1
	 */
	private static function to_1() {
		wp_set_option_autoload_values(
			[
				NPX_BM_OPTION             => false,
				NPX_BM_CATEGORIES         => false,
				NPX_BM_POST_TYPES         => false,
				NPX_BM_VISIBLE_POST_TYPES => false,
			]
		);
	}
}
