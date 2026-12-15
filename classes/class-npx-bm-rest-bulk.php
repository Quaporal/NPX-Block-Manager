<?php
/**
 * REST controller for bulk enabling/disabling.
 *
 * @package npx-block-manager
 */

/**
 * Endpoint: POST /bulk_process. Enables or disables a list of blocks or
 * patterns at once (the switches in category headings).
 *
 * @since 1.1
 */
class NPX_BM_REST_Bulk extends NPX_BM_REST_Controller {

	/**
	 * Register the route.
	 *
	 * @since 1.1
	 */
	public function register_routes() {
		$this->add_route(
			'/bulk_process',
			'process',
			[
				'blocks'    => [
					'type'              => 'array',
					'items'             => [ 'type' => 'string' ],
					'default'           => [],
					'validate_callback' => [ 'NPX_BM_REST_Controller', 'validate_item_names' ],
				],
				'type'      => self::enum_arg( [ 'blocks', 'patterns' ], 'blocks' ),
				'direction' => self::enum_arg( [ 'enable', 'disable' ], 'enable' ),
			]
		);
	}

	/**
	 * Enable or disable every given name.
	 *
	 * @since 1.1
	 * @param  WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public function process( WP_REST_Request $request ) {
		$names    = $request['blocks'];
		$patterns = 'patterns' === $request['type'];
		$disable  = 'disable' === $request['direction'];
		$list     = $patterns ? 'NPX_BM_Patterns' : 'NPX_BM_Blocks';
		$disabled = $list::get_disabled();

		if ( empty( $names ) ) {
			return self::error( 'npx_bm_nothing_to_process', __( 'Nothing to process.', 'npx-block-manager' ) );
		}

		$disabled = $disable ? array_merge( $disabled, $names ) : array_diff( $disabled, $names );

		return rest_ensure_response(
			[
				'success'  => true,
				'msg'      => $this->message( $patterns, $disable ),
				'disabled' => $list::save( $disabled ),
			]
		);
	}

	/**
	 * Translated result message.
	 *
	 * @since 1.1
	 * @param  bool $patterns True for patterns, false for blocks.
	 * @param  bool $disable  True when disabled, false when enabled.
	 * @return string
	 */
	private function message( $patterns, $disable ) {
		if ( $patterns ) {
			return $disable
				? __( 'All patterns in category disabled', 'npx-block-manager' )
				: __( 'All patterns in category enabled', 'npx-block-manager' );
		}

		return $disable
			? __( 'All blocks in category disabled', 'npx-block-manager' )
			: __( 'All blocks in category enabled', 'npx-block-manager' );
	}
}
