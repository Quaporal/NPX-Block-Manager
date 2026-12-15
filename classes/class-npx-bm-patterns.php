<?php
/**
 * Block patterns data and unregistration class.
 *
 * @package npx-block-manager
 */

/**
 * Pattern data helpers and front-end unregistration.
 *
 * Handles block pattern management — both the admin-side data retrieval and
 * the front-end/editor-side unregistration of disabled patterns.
 *
 * Patterns can be disabled in two ways (see NPX_BM_Name_List):
 *
 *   1. Via the `npx_bm_disabled_patterns` WP option (admin UI toggles).
 *   2. Via the `npx_bm_disabled_patterns` filter (theme/code-level overrides).
 *
 * Additionally, three "virtual" pattern names control whole pattern sources:
 *   - `npx_bm/remote-patterns`        – disables loading of remote block patterns.
 *   - `npx_bm/core-patterns`          – removes core block patterns theme support.
 *   - `npx_bm/uncategorized-patterns` – unregisters patterns that have no category.
 *
 * The constructor hooks into `init` and `after_setup_theme` to unregister
 * disabled patterns before the editor loads. The option is autoloaded because
 * it is read on every request.
 *
 * @since   1.0
 * @package npx-block-manager
 */
class NPX_BM_Patterns extends NPX_BM_Name_List {

	const OPTION   = NPX_BM_PATTERNS;
	const FILTER   = 'npx_bm_disabled_patterns';
	const AUTOLOAD = true;

	/**
	 * Set up hooks for front-end/editor pattern unregistration.
	 *
	 * Caches the full disabled list once to avoid redundant DB queries,
	 * then conditionally disables remote patterns and registers the
	 * unregistration hooks.
	 *
	 * @since 1.0
	 */
	public function __construct() {
		// Late priority so patterns registered by themes and plugins on `init` are also caught.
		add_action( 'init', [ $this, 'unregister_patterns' ], 9999 );
		add_action( 'after_setup_theme', [ $this, 'remove_core_patterns' ] );

		// Disable remote block pattern loading if the virtual pattern is disabled.
		if ( ! self::is_settings_page() && in_array( 'npx_bm/remote-patterns', self::get_all_disabled(), true ) ) {
			add_filter( 'should_load_remote_block_patterns', '__return_false' );
		}
	}

	/**
	 * Whether the current request is the Block Manager settings page.
	 *
	 * Pattern restrictions are not applied there, so the Patterns tab can
	 * list (and re-enable) everything that is registered.
	 *
	 * @since 1.1
	 * @return bool
	 */
	private static function is_settings_page() {
		return isset( $_GET['page'] ) && 'block-manager' === sanitize_key( $_GET['page'] ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	}

	/**
	 * Get the virtual patterns that control whole pattern sources.
	 *
	 * @since 1.1
	 * @return array[] Each entry has 'name', 'title' and 'description' keys.
	 */
	public static function get_virtual_patterns() {
		return [
			[
				'name'        => 'npx_bm/core-patterns',
				'title'       => __( 'Core patterns', 'npx-block-manager' ),
				'description' => __( 'Patterns bundled with WordPress', 'npx-block-manager' ),
			],
			[
				'name'        => 'npx_bm/remote-patterns',
				'title'       => __( 'Remote patterns', 'npx-block-manager' ),
				'description' => __( 'Patterns loaded from the WordPress.org pattern directory', 'npx-block-manager' ),
			],
			[
				'name'        => 'npx_bm/uncategorized-patterns',
				'title'       => __( 'Uncategorized patterns', 'npx-block-manager' ),
				'description' => __( 'Registered patterns that have no category', 'npx-block-manager' ),
			],
		];
	}

	/**
	 * Remove core block patterns theme support.
	 *
	 * Fires on `after_setup_theme`. Only acts if the virtual
	 * `npx_bm/core-patterns` name is in the disabled list.
	 *
	 * @since 1.0
	 */
	public function remove_core_patterns() {
		if ( ! self::is_settings_page() && in_array( 'npx_bm/core-patterns', self::get_all_disabled(), true ) ) {
			remove_theme_support( 'core-block-patterns' );
		}
	}

	/**
	 * Unregister disabled patterns on init.
	 *
	 * Handles individually disabled patterns and, when the virtual
	 * `npx_bm/uncategorized-patterns` name is disabled, every registered
	 * pattern without a category. Skipped on the Block Manager settings page.
	 *
	 * @since 1.0
	 */
	public function unregister_patterns() {
		if (
			! class_exists( 'WP_Block_Patterns_Registry' ) ||
			! function_exists( 'unregister_block_pattern' ) ||
			self::is_settings_page()
		) {
			return;
		}

		$patterns          = WP_Block_Patterns_Registry::get_instance()->get_all_registered();
		$disabled_patterns = self::get_all_disabled();

		if ( empty( $patterns ) || empty( $disabled_patterns ) ) {
			return;
		}

		$to_unregister = array_intersect( $disabled_patterns, wp_list_pluck( $patterns, 'name' ) );

		if ( in_array( 'npx_bm/uncategorized-patterns', $disabled_patterns, true ) ) {
			foreach ( $patterns as $pattern ) {
				if ( empty( $pattern['categories'] ) ) {
					$to_unregister[] = $pattern['name'];
				}
			}
		}

		foreach ( array_unique( $to_unregister ) as $pattern_name ) {
			unregister_block_pattern( $pattern_name );
		}
	}

	/**
	 * Get all registered patterns grouped by category, with disabled state.
	 *
	 * Builds a structured array suitable for the admin UI Patterns tab.
	 * Each category entry contains its label, name, and an array of pattern
	 * objects. Uncategorized patterns are grouped under 'uncategorized'.
	 * Empty categories are removed.
	 *
	 * @since 1.0
	 * @return array Associative array keyed by category slug, each containing
	 *               'label', 'name', 'description', and 'patterns' keys.
	 */
	public static function get_all_patterns() {
		if ( ! class_exists( 'WP_Block_Patterns_Registry' ) ) {
			return [];
		}

		$patterns   = WP_Block_Patterns_Registry::get_instance()->get_all_registered();
		$categories = WP_Block_Pattern_Categories_Registry::get_instance()->get_all_registered();

		$formatted = [];
		foreach ( $categories as $category ) {
			$formatted[ $category['name'] ] = [
				'label'       => $category['label'] ?? '',
				'name'        => $category['name'] ?? '',
				'description' => $category['description'] ?? '',
				'patterns'    => [],
			];
		}

		foreach ( $patterns as $pattern ) {
			if ( empty( $pattern['title'] ) ) {
				continue;
			}

			if ( ! empty( $pattern['categories'] ) ) {
				$category = $pattern['categories'][0];
				if ( ! isset( $formatted[ $category ] ) ) {
					$formatted[ $category ] = [
						'label'       => $category,
						'name'        => $category,
						'description' => '',
						'patterns'    => [],
					];
				}
				$formatted[ $category ]['patterns'][] = $pattern;
			} else {
				$formatted['uncategorized']['patterns'][] = $pattern;
			}
		}

		foreach ( $formatted as $key => $value ) {
			if ( empty( $value['patterns'] ) ) {
				unset( $formatted[ $key ] );
			}
		}

		if ( isset( $formatted['uncategorized'] ) ) {
			$formatted['uncategorized']['label'] = __( 'Uncategorized', 'npx-block-manager' );
			$formatted['uncategorized']['name']  = __( 'Uncategorized', 'npx-block-manager' );
		}

		return $formatted;
	}
}
