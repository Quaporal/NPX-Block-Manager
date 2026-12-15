<?php
/**
 * REST controller for per-post-type settings.
 *
 * @package npx-block-manager
 */

/**
 * Endpoints: POST /post_type_save, /post_type_reset and /post_types_visible.
 *
 * @since 1.1
 */
class NPX_BM_REST_Post_Types extends NPX_BM_REST_Controller {

	/**
	 * Register the routes.
	 *
	 * @since 1.1
	 */
	public function register_routes() {
		$this->add_route(
			'/post_type_save',
			'save',
			[
				'post_type' => [
					'type'              => 'string',
					'required'          => true,
					'validate_callback' => [ 'NPX_BM_REST_Controller', 'validate_post_type' ],
				],
				'blocks'    => [
					'type'              => 'array',
					'items'             => [ 'type' => 'string' ],
					'default'           => [],
					'validate_callback' => [ 'NPX_BM_REST_Controller', 'validate_item_names' ],
				],
			]
		);

		$this->add_route(
			'/post_type_reset',
			'reset',
			[
				'post_type' => [
					'type'              => 'string',
					'validate_callback' => [ 'NPX_BM_REST_Controller', 'validate_post_type' ],
				],
				'all'       => [
					'type'    => 'boolean',
					'default' => false,
				],
			]
		);

		$this->add_route(
			'/post_types_visible',
			'set_visible',
			[
				'post_types' => [
					'type'              => 'array',
					'items'             => [ 'type' => 'string' ],
					'required'          => true,
					'validate_callback' => function ( $value ) {
						return is_array( $value ) && array_filter( $value, 'is_string' ) === $value;
					},
				],
			]
		);
	}

	/**
	 * Replace the disabled-block list of one post type.
	 *
	 * @since 1.1
	 * @param  WP_REST_Request $request Request object.
	 * @return WP_REST_Response
	 */
	public function save( WP_REST_Request $request ) {
		return rest_ensure_response(
			[
				'success' => true,
				'blocks'  => NPX_BM_Post_Types::save( $request['post_type'], $request['blocks'] ),
			]
		);
	}

	/**
	 * Reset one post type, or all of them.
	 *
	 * @since 1.1
	 * @param  WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public function reset( WP_REST_Request $request ) {
		if ( $request['all'] ) {
			NPX_BM_Post_Types::reset();
		} elseif ( $request['post_type'] ) {
			NPX_BM_Post_Types::reset( $request['post_type'] );
		} else {
			return self::error( 'npx_bm_missing_post_type', __( 'Missing post_type.', 'npx-block-manager' ) );
		}

		return rest_ensure_response( [ 'success' => true ] );
	}

	/**
	 * Choose which post types get a tab.
	 *
	 * @since 1.1
	 * @param  WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public function set_visible( WP_REST_Request $request ) {
		if ( ! NPX_BM_Post_Types::save_visible( $request['post_types'] ) ) {
			return self::error( 'npx_bm_no_post_types', __( 'Select at least one post type.', 'npx-block-manager' ) );
		}

		return rest_ensure_response(
			[
				'success'    => true,
				'post_types' => NPX_BM_Post_Types::get_for_ui(),
			]
		);
	}
}
