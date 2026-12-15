<?php
/**
 * Category overrides data class.
 *
 * @package npx-block-manager
 */

/**
 * Category data helpers.
 *
 * Manages block-to-category reassignment data. Users can move any block to a
 * different category in the inserter (e.g. move "core/image" from "Media" to
 * "Design"). Each override is stored as:
 *
 *     { 'block' => 'core/image', 'cat' => 'design' }
 *
 * Overrides can come from two sources:
 *
 *   1. The `npx_bm_categories` WP option (admin UI drag-and-drop).
 *   2. The `npx_bm_block_categories` filter (theme/code-level overrides).
 *
 * @since   1.0
 * @package npx-block-manager
 */
class NPX_BM_Categories {

	/**
	 * Get category overrides stored in the WP option (admin UI changes).
	 *
	 * @since 1.0
	 * @return array[] Array of associative arrays, each with 'block' and 'cat' keys.
	 */
	public static function get_categories() {
		$categories = get_option( NPX_BM_CATEGORIES, [] );
		return is_array( $categories ) ? array_values( $categories ) : [];
	}

	/**
	 * Get category overrides applied via the `npx_bm_block_categories` filter.
	 *
	 * These overrides are always applied regardless of the admin UI state.
	 * They appear as "filtered" (non-editable) in the Categories tab.
	 *
	 * @since 1.0
	 * @return array[] Array of override entries from the filter hook.
	 */
	public static function get_filtered() {
		$blocks = apply_filters( 'npx_bm_block_categories', [] );
		return ! empty( $blocks ) ? array_values( $blocks ) : [];
	}

	/**
	 * Get the combined list of all category overrides (option + filter).
	 *
	 * Used by the block editor script to apply all category reassignments.
	 *
	 * @since 1.0
	 * @return array[] Merged array of all category override entries.
	 */
	public static function get_all() {
		$updated  = self::get_categories();
		$filtered = self::get_filtered();
		$blocks   = array_merge( $updated, $filtered );
		return ! empty( $blocks ) ? $blocks : [];
	}

	/**
	 * Get the stored overrides without the blocks a filter already covers.
	 *
	 * This is what the settings page shows as "changed in the UI". It is a
	 * pure function; it never touches the database.
	 *
	 * @since 1.1
	 * @param  array[] $options  Category overrides from the WP option.
	 * @param  array[] $filtered Category overrides from the filter hook.
	 * @return array[]
	 */
	public static function exclude_filtered( array $options, array $filtered ) {
		$blocks = array_filter( array_column( $filtered, 'block' ) );
		return array_values(
			array_filter(
				$options,
				function ( $item ) use ( $blocks ) {
					return isset( $item['block'] ) && ! in_array( $item['block'], $blocks, true );
				}
			)
		);
	}

	/**
	 * Save the overrides, dropping blocks a filter already covers.
	 *
	 * @since 1.1
	 * @param  array[] $overrides List of [ 'block' => name, 'cat' => slug ] entries.
	 * @return array[] The list that was stored.
	 */
	public static function save( array $overrides ) {
		$overrides = self::exclude_filtered( $overrides, self::get_filtered() );
		update_option( NPX_BM_CATEGORIES, $overrides, false );
		return $overrides;
	}

	/**
	 * Delete all stored overrides.
	 *
	 * @since 1.1
	 */
	public static function reset() {
		delete_option( NPX_BM_CATEGORIES );
	}
}
