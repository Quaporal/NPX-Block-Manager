<?php
/**
 * Base class for settings that are a flat list of names.
 *
 * @package npx-block-manager
 */

/**
 * A list of names (blocks or patterns) that comes from two places:
 *
 *   1. The WP option edited on the settings page.
 *   2. A PHP filter set in theme or plugin code.
 *
 * Names from the filter are "filtered": always applied, locked in the UI, and
 * never stored in the option. Subclasses only declare the option and filter
 * names; all behaviour lives here.
 *
 * Reading never writes to the database. Writing goes through save(), which
 * strips filtered names, so the stored option is always clean.
 *
 * @since 1.1
 */
abstract class NPX_BM_Name_List {

	/**
	 * Option name. Set by the subclass.
	 *
	 * @var string
	 */
	const OPTION = '';

	/**
	 * Filter name that lets code add names. Set by the subclass.
	 *
	 * @var string
	 */
	const FILTER = '';

	/**
	 * Whether the option is needed on every request (front end included).
	 * Options that are only read in the admin or the editor are not autoloaded.
	 *
	 * @var bool
	 */
	const AUTOLOAD = false;

	/**
	 * Get the names stored in the option (settings page toggles only).
	 *
	 * @since 1.0
	 * @return string[] Flat list, e.g. [ 'core/verse', 'core/code' ].
	 */
	public static function get_disabled() {
		$names = get_option( static::OPTION, [] );
		return is_array( $names ) ? array_values( $names ) : [];
	}

	/**
	 * Get the names added by the filter (always applied, locked in the UI).
	 *
	 * @since 1.0
	 * @return string[]
	 */
	public static function get_filtered() {
		// The filter name is declared by each subclass (npx_bm_disabled_blocks / npx_bm_disabled_patterns).
		$names = apply_filters( static::FILTER, [] ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.DynamicHooknameFound
		return is_array( $names ) ? array_values( $names ) : [];
	}

	/**
	 * Get the effective list: option plus filter, without duplicates.
	 *
	 * @since 1.0
	 * @return string[]
	 */
	public static function get_all_disabled() {
		return array_values( array_unique( array_merge( static::get_disabled(), static::get_filtered() ) ) );
	}

	/**
	 * Get the option's names without the ones the filter already covers.
	 *
	 * This is what the settings page shows as "disabled by the UI". It is a
	 * pure function; it never touches the database.
	 *
	 * @since 1.1
	 * @param  string[] $options  Names from the option.
	 * @param  string[] $filtered Names from the filter.
	 * @return string[]
	 */
	public static function exclude_filtered( array $options, array $filtered ) {
		return array_values( array_diff( $options, $filtered ) );
	}

	/**
	 * Save the option, dropping filtered names and duplicates.
	 *
	 * @since 1.1
	 * @param  string[] $names Names to store.
	 * @return string[] The list that was stored.
	 */
	public static function save( array $names ) {
		$names = array_values( array_unique( array_diff( $names, static::get_filtered() ) ) );
		update_option( static::OPTION, $names, static::AUTOLOAD );
		return $names;
	}

	/**
	 * Delete the option, re-enabling everything that was disabled in the UI.
	 *
	 * @since 1.1
	 */
	public static function reset() {
		delete_option( static::OPTION );
	}
}
