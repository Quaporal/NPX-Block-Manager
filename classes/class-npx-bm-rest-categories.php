<?php
/**
 * REST controller for block category overrides.
 *
 * @package npx-block-manager
 */

/**
 * Endpoints: POST /category_update and POST /category_reset.
 *
 * @since 1.1
 */
class NPX_BM_REST_Categories extends NPX_BM_REST_Controller {

	/**
	 * Register the routes.
	 *
	 * @since 1.1
	 */
	public function register_routes() {
		$this->add_route(
			'/category_update',
			'update',
			[
				'type'     => self::enum_arg( [ 'add', 'remove' ], 'add' ),
				'block'    => self::name_arg(),
				'title'    => self::title_arg(),
				'category' => [
					'type'              => 'string',
					'default'           => '',
					'sanitize_callback' => 'sanitize_key',
				],
			]
		);
		$this->add_route( '/category_reset', 'reset' );
	}

	/**
	 * Set or remove the category override of one block.
	 *
	 * @since 1.1
	 * @param  WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public function update( WP_REST_Request $request ) {
		$type     = $request['type'];
		$block    = $request['block'];
		$title    = $request['title'] ? $request['title'] : $block;
		$category = $request['category'];

		if ( 'add' === $type && '' === $category ) {
			return self::error( 'npx_bm_missing_category', __( 'Missing category.', 'npx-block-manager' ) );
		}

		$overrides = array_filter(
			NPX_BM_Categories::get_categories(),
			function ( $item ) use ( $block ) {
				return isset( $item['block'] ) && $item['block'] !== $block;
			}
		);

		if ( 'add' === $type ) {
			$overrides[] = [
				'block' => $block,
				'cat'   => $category,
			];
		}

		return rest_ensure_response(
			[
				'success'    => true,
				'msg'        => sprintf(
					/* translators: %s: block title. */
					__( '%s category updated', 'npx-block-manager' ),
					$title
				),
				'categories' => NPX_BM_Categories::save( $overrides ),
			]
		);
	}

	/**
	 * Remove every stored category override.
	 *
	 * @since 1.1
	 * @return WP_REST_Response
	 */
	public function reset() {
		NPX_BM_Categories::reset();

		return rest_ensure_response(
			[
				'success' => true,
				'msg'     => __( 'Categories reset successfully.', 'npx-block-manager' ),
			]
		);
	}
}
