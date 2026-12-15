<?php
/**
 * Main plugin class.
 *
 * @package npx-block-manager
 */

/**
 * Plugin singleton: loads the plugin files, the text domain, and the block editor script.
 *
 * @since 1.0
 */
class NPX_Block_Manager {

	/**
	 * Singleton instance.
	 *
	 * @var self|null
	 */
	private static $instance = null;

	/**
	 * Return the singleton instance, creating it on first call.
	 *
	 * @since 1.0
	 * @return self
	 */
	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new NPX_Block_Manager();
		}
		return self::$instance;
	}

	/**
	 * REST controllers, registered on `rest_api_init`.
	 *
	 * @var string[]
	 */
	const REST_CONTROLLERS = [
		'NPX_BM_REST_Blocks',
		'NPX_BM_REST_Patterns',
		'NPX_BM_REST_Categories',
		'NPX_BM_REST_Bulk',
		'NPX_BM_REST_Post_Types',
	];

	/**
	 * Hook everything up. Classes are loaded on demand by the autoloader in block-manager.php.
	 *
	 * @since 1.0
	 */
	private function __construct() {
		add_action( 'init', [ $this, 'load_textdomain' ] );
		add_action( 'admin_init', [ 'NPX_BM_Upgrader', 'maybe_upgrade' ] );
		add_action( 'rest_api_init', [ $this, 'register_rest_routes' ] );
		add_action( 'enqueue_block_editor_assets', [ $this, 'enqueue_block_editor_assets' ] );
		add_filter( 'allowed_block_types_all', [ $this, 'filter_allowed_block_types' ], 100, 2 );

		// These classes add their own hooks when constructed.
		new NPX_BM_Admin();
		new NPX_BM_Patterns();
	}

	/**
	 * Register the routes of every REST controller.
	 *
	 * @since 1.1
	 */
	public function register_rest_routes() {
		foreach ( self::REST_CONTROLLERS as $controller ) {
			( new $controller() )->register_routes();
		}
	}

	/**
	 * Load the plugin's translations from the /languages directory.
	 *
	 * @since 1.1
	 */
	public function load_textdomain() {
		load_plugin_textdomain( 'npx-block-manager', false, dirname( NPX_BM_BASENAME ) . '/languages' );
	}

	/**
	 * Enqueue the block editor script and pass disabled block/category data.
	 *
	 * @since 1.0
	 */
	public function enqueue_block_editor_assets() {
		$screen       = get_current_screen();
		$dependencies = [ 'wp-blocks', 'wp-dom-ready', 'wp-hooks' ];

		if ( is_object( $screen ) ) {
			if ( 'site-editor' === $screen->id ) {
				$dependencies[] = 'wp-edit-site';
			} elseif ( 'widgets' === $screen->id ) {
				$dependencies[] = 'wp-edit-widgets';
			} else {
				$dependencies[] = 'wp-edit-post';
			}
		} else {
			$dependencies[] = 'wp-edit-post';
		}

		wp_enqueue_script(
			'block-manager',
			NPX_BM_URL . '/assets/js/block-manager.js',
			$dependencies,
			NPX_BM_VERSION,
			false
		);

		// Merge globally disabled blocks with per-post-type disabled blocks.
		$post_type  = is_object( $screen ) && $screen->post_type ? $screen->post_type : '';
		$all_blocks = self::get_disabled_blocks( $post_type );

		wp_localize_script(
			'block-manager',
			'npx_bm_editor',
			[
				'blocks'     => $all_blocks,
				'categories' => NPX_BM_Categories::get_all(),
			]
		);
	}

	/**
	 * Get every disabled block (and variation) name that applies to a post type.
	 *
	 * Globally disabled blocks (option and filter) plus the blocks disabled for
	 * that post type.
	 *
	 * @since 1.1
	 * @param  string $post_type Post type slug, or '' outside a post editor.
	 * @return string[]
	 */
	public static function get_disabled_blocks( $post_type = '' ) {
		$global_blocks = NPX_BM_Blocks::get_all_disabled();
		$pt_blocks     = $post_type ? NPX_BM_Post_Types::get_for_post_type( $post_type ) : [];

		return array_values( array_unique( array_merge( $global_blocks, $pt_blocks ) ) );
	}

	/**
	 * Remove disabled blocks from the editor's list of allowed block types.
	 *
	 * This complements the browser-side removal in assets/js/block-manager.js:
	 * it also covers blocks that register after the page has loaded. Variations
	 * (`variation;…`) cannot be removed here and are left to the script.
	 *
	 * Caveat: an allow-list only knows blocks registered in PHP, so a block
	 * registered only in JavaScript would drop out of the inserter. Return false
	 * from the `npx_bm_server_side_removal` filter to turn this off.
	 *
	 * @since 1.1
	 * @param  bool|string[]           $allowed Allowed block types, or true for all.
	 * @param  WP_Block_Editor_Context $context Editor context.
	 * @return bool|string[]
	 */
	public function filter_allowed_block_types( $allowed, $context ) {
		/**
		 * Filter whether disabled blocks are also removed on the server.
		 *
		 * @since 1.1
		 * @param bool $enabled Default true.
		 */
		if ( false === $allowed || ! apply_filters( 'npx_bm_server_side_removal', true ) ) {
			return $allowed;
		}

		$post_type = ( $context instanceof WP_Block_Editor_Context && ! empty( $context->post ) ) ? $context->post->post_type : '';

		$disabled = array_filter(
			self::get_disabled_blocks( $post_type ),
			static function ( $name ) {
				// core/paragraph is the editor's default block; the script never removes it either.
				return 'core/paragraph' !== $name && 0 !== strpos( $name, 'variation;' );
			}
		);

		if ( ! $disabled ) {
			return $allowed;
		}

		if ( true === $allowed ) {
			$allowed = array_keys( WP_Block_Type_Registry::get_instance()->get_all_registered() );
		}

		return array_values( array_diff( (array) $allowed, $disabled ) );
	}

	/**
	 * Check whether the current user has access to Block Manager.
	 *
	 * @since 1.0
	 * @return bool
	 */
	public static function has_access() {
		return current_user_can( apply_filters( 'npx_bm_user_role', 'activate_plugins' ) );
	}
}
