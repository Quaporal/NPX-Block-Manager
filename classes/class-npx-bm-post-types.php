<?php
/**
 * Per-post-type block restrictions class.
 *
 * @package npx-block-manager
 */

/**
 * Per-post-type block management.
 *
 * Stores a map of post-type slugs to arrays of disabled block names.
 * Unlike global block disabling (which affects every editor), post-type
 * restrictions only hide blocks for editors of that specific type.
 *
 * Data structure in the `npx_bm_post_type_blocks` option:
 *
 *     [
 *         'post' => [ 'core/verse', 'core/code' ],
 *         'page' => [ 'core/latest-posts' ],
 *     ]
 *
 * At editor load time, these are merged with the global disabled list
 * in `NPX_Block_Manager::enqueue_block_editor_assets()`.
 *
 * @since   1.1
 * @package npx-block-manager
 */
class NPX_BM_Post_Types {

	/**
	 * Get the post types that can be managed from the Post Types tab.
	 *
	 * A post type qualifies when it has a UI and uses the block editor, which
	 * leaves out Media, ACF/SCF internals, Contact Form 7, newsletter data and
	 * other types that never load the editor. WordPress internals that use the
	 * editor but are not content (patterns, templates, navigation) are removed
	 * explicitly. The result is filterable via `npx_bm_post_types`.
	 *
	 * @since 1.1
	 * @return array[] List of [ 'name' => slug, 'label' => label ] entries.
	 */
	public static function get_manageable() {
		if ( ! function_exists( 'use_block_editor_for_post_type' ) ) {
			require_once ABSPATH . 'wp-admin/includes/post.php';
		}

		$internal = [
			'wp_block',
			'wp_template',
			'wp_template_part',
			'wp_navigation',
			'wp_global_styles',
			'nav_menu_item',
		];

		$result = [];
		foreach ( get_post_types( [ 'show_ui' => true ], 'objects' ) as $pt ) {
			if ( in_array( $pt->name, $internal, true ) || ! use_block_editor_for_post_type( $pt->name ) ) {
				continue;
			}
			$result[] = [
				'name'  => $pt->name,
				'label' => $pt->label,
			];
		}

		/**
		 * Filter the post types shown in the Post Types tab.
		 *
		 * @since 1.1
		 * @param array[] $result List of [ 'name' => slug, 'label' => label ] entries.
		 */
		return array_values( apply_filters( 'npx_bm_post_types', $result ) );
	}

	/**
	 * Get the manageable post types, each flagged with whether it gets a tab.
	 *
	 * Until a selection has been saved, every manageable post type is visible.
	 *
	 * @since 1.1
	 * @return array[] List of [ 'name', 'label', 'visible' ] entries.
	 */
	public static function get_for_ui() {
		$saved = get_option( NPX_BM_VISIBLE_POST_TYPES, null );
		$saved = is_array( $saved ) && $saved ? $saved : null;

		return array_map(
			function ( $pt ) use ( $saved ) {
				$pt['visible'] = null === $saved || in_array( $pt['name'], $saved, true );
				return $pt;
			},
			self::get_manageable()
		);
	}

	/**
	 * Save which post types get a tab.
	 *
	 * Unknown slugs are dropped. Selecting every manageable post type clears
	 * the option, so post types registered later are shown automatically.
	 *
	 * @since 1.1
	 * @param  string[] $slugs Post type slugs to show.
	 * @return string[] The slugs that were kept (empty if none were valid).
	 */
	public static function save_visible( array $slugs ) {
		$eligible = wp_list_pluck( self::get_manageable(), 'name' );
		$kept     = array_values( array_intersect( $eligible, $slugs ) );

		if ( $kept ) {
			if ( count( $kept ) === count( $eligible ) ) {
				delete_option( NPX_BM_VISIBLE_POST_TYPES );
			} else {
				update_option( NPX_BM_VISIBLE_POST_TYPES, $kept, false );
			}
		}

		return $kept;
	}

	/**
	 * Get the full post-type → disabled-blocks map from the WP option.
	 *
	 * @since 1.1
	 * @return array Associative array keyed by post-type slug.
	 *               Each value is a flat array of disabled block names.
	 *               Example: [ 'post' => ['core/image'], 'page' => [] ]
	 */
	public static function get_all() {
		$data = get_option( NPX_BM_POST_TYPES, [] );
		return is_array( $data ) ? $data : [];
	}

	/**
	 * Get the disabled blocks for a single post type.
	 *
	 * @since 1.1
	 * @param  string $post_type The post type slug (e.g. 'post', 'page').
	 * @return string[] Array of disabled block names for that post type.
	 */
	public static function get_for_post_type( $post_type ) {
		$all = self::get_all();
		return isset( $all[ $post_type ] ) && is_array( $all[ $post_type ] ) ? $all[ $post_type ] : [];
	}

	/**
	 * Save the disabled blocks for a single post type.
	 *
	 * Sanitizes, deduplicates, and re-indexes the block list before saving.
	 * Merges into the existing map so other post types are unaffected.
	 *
	 * @since 1.1
	 * @param  string   $post_type The post type slug.
	 * @param  string[] $blocks    Array of block names to disable.
	 * @return string[] The saved (sanitized, deduplicated) block list.
	 */
	public static function save( $post_type, array $blocks ) {
		$all               = self::get_all();
		$all[ $post_type ] = array_values( array_unique( array_map( 'sanitize_text_field', $blocks ) ) );
		update_option( NPX_BM_POST_TYPES, $all, false );
		return $all[ $post_type ];
	}

	/**
	 * Reset (clear) disabled blocks for a specific post type, or all post types.
	 *
	 * @since 1.1
	 * @param string|null $post_type The post type slug to reset, or null to reset all.
	 */
	public static function reset( $post_type = null ) {
		if ( null === $post_type ) {
			delete_option( NPX_BM_POST_TYPES );
		} else {
			$all = self::get_all();
			unset( $all[ $post_type ] );
			update_option( NPX_BM_POST_TYPES, $all, false );
		}
	}
}
