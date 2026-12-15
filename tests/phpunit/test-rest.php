<?php
/**
 * Tests for the REST endpoints.
 *
 * @package npx-block-manager
 */

/**
 * @covers NPX_BM_REST_Controller
 * @covers NPX_BM_REST_Name_List_Controller
 * @covers NPX_BM_REST_Blocks
 * @covers NPX_BM_REST_Patterns
 * @covers NPX_BM_REST_Bulk
 * @covers NPX_BM_REST_Post_Types
 */
class NPX_BM_Test_REST extends WP_UnitTestCase {

	/**
	 * Build the REST server with this plugin's routes registered.
	 */
	public function set_up() {
		parent::set_up();
		$GLOBALS['wp_rest_server'] = null;
		rest_get_server();
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'administrator' ] ) );
	}

	/**
	 * Drop the server so the next test registers routes again.
	 */
	public function tear_down() {
		$GLOBALS['wp_rest_server'] = null;
		parent::tear_down();
	}

	/**
	 * Send a POST request to a route of this plugin.
	 *
	 * @param  string $route  Route, e.g. '/npx_bm/toggle'.
	 * @param  array  $params Body parameters.
	 * @return WP_REST_Response
	 */
	private function post( $route, array $params = [] ) {
		$request = new WP_REST_Request( 'POST', $route );
		$request->set_header( 'content-type', 'application/json' );
		$request->set_body( wp_json_encode( $params ) );
		return rest_do_request( $request );
	}

	public function test_all_routes_are_registered() {
		$routes = array_keys( rest_get_server()->get_routes( 'npx_bm' ) );

		$this->assertCount( 11, $routes );
	}

	public function test_visitors_and_subscribers_are_rejected() {
		wp_set_current_user( 0 );
		$this->assertSame( 401, $this->post( '/npx_bm/toggle', [ 'block' => 'core/verse' ] )->get_status() );

		wp_set_current_user( self::factory()->user->create( [ 'role' => 'subscriber' ] ) );
		$this->assertSame( 403, $this->post( '/npx_bm/toggle', [ 'block' => 'core/verse' ] )->get_status() );
	}

	public function test_toggle_disables_and_enables_a_block() {
		$data = $this->post(
			'/npx_bm/toggle',
			[
				'block' => 'core/verse',
				'type'  => 'disable',
			]
		)->get_data();

		$this->assertTrue( $data['success'] );
		$this->assertSame( [ 'core/verse' ], $data['disabled_blocks'] );

		$data = $this->post(
			'/npx_bm/toggle',
			[
				'block' => 'core/verse',
				'type'  => 'enable',
			]
		)->get_data();

		$this->assertSame( [], $data['disabled_blocks'] );
	}

	public function test_toggle_accepts_variation_names_and_rejects_malformed_ones() {
		$ok = $this->post(
			'/npx_bm/toggle',
			[
				'block' => 'variation;core/embed;youtube',
				'type'  => 'disable',
			]
		);
		$this->assertSame( 200, $ok->get_status() );

		foreach ( [ 'verse', 'core/verse;x', '../core/verse', 'core/verse<script>' ] as $bad ) {
			$this->assertSame( 400, $this->post( '/npx_bm/toggle', [ 'block' => $bad ] )->get_status(), $bad );
		}
	}

	public function test_toggle_rejects_an_unknown_type() {
		$response = $this->post(
			'/npx_bm/toggle',
			[
				'block' => 'core/verse',
				'type'  => 'explode',
			]
		);

		$this->assertSame( 400, $response->get_status() );
	}

	public function test_pattern_toggle_accepts_virtual_patterns() {
		$data = $this->post(
			'/npx_bm/pattern',
			[
				'pattern' => 'npx_bm/core-patterns',
				'type'    => 'disable',
			]
		)->get_data();

		$this->assertSame( [ 'npx_bm/core-patterns' ], $data['disabled_patterns'] );
	}

	public function test_bulk_process_disables_and_enables_names() {
		$data = $this->post(
			'/npx_bm/bulk_process',
			[
				'blocks'    => [ 'core/verse', 'core/code' ],
				'type'      => 'blocks',
				'direction' => 'disable',
			]
		)->get_data();
		$this->assertSame( [ 'core/verse', 'core/code' ], $data['disabled'] );

		$data = $this->post(
			'/npx_bm/bulk_process',
			[
				'blocks'    => [ 'core/verse' ],
				'type'      => 'blocks',
				'direction' => 'enable',
			]
		)->get_data();
		$this->assertSame( [ 'core/code' ], $data['disabled'] );
	}

	public function test_bulk_process_with_no_names_is_an_error() {
		$this->assertSame( 400, $this->post( '/npx_bm/bulk_process', [ 'blocks' => [] ] )->get_status() );
	}

	public function test_post_type_save_requires_a_registered_post_type() {
		$bad = $this->post(
			'/npx_bm/post_type_save',
			[
				'post_type' => 'not_a_post_type',
				'blocks'    => [ 'core/verse' ],
			]
		);
		$this->assertSame( 400, $bad->get_status() );

		$good = $this->post(
			'/npx_bm/post_type_save',
			[
				'post_type' => 'post',
				'blocks'    => [ 'core/verse' ],
			]
		);
		$this->assertSame( [ 'core/verse' ], $good->get_data()['blocks'] );
	}

	public function test_post_type_reset_needs_a_target() {
		$this->assertSame( 400, $this->post( '/npx_bm/post_type_reset' )->get_status() );

		NPX_BM_Post_Types::save( 'post', [ 'core/verse' ] );
		$this->assertSame( 200, $this->post( '/npx_bm/post_type_reset', [ 'all' => true ] )->get_status() );
		$this->assertSame( [], NPX_BM_Post_Types::get_all() );
	}

	public function test_post_types_visible_requires_at_least_one_valid_type() {
		$bad = $this->post( '/npx_bm/post_types_visible', [ 'post_types' => [ 'not_a_post_type' ] ] );
		$this->assertSame( 400, $bad->get_status() );

		$good = $this->post( '/npx_bm/post_types_visible', [ 'post_types' => [ 'post' ] ] );
		$this->assertSame( 200, $good->get_status() );
	}
}
