<?php
/**
 * Tests for the server-side removal of disabled blocks.
 *
 * @package npx-block-manager
 */

/**
 * @covers NPX_Block_Manager::filter_allowed_block_types
 * @covers NPX_Block_Manager::get_disabled_blocks
 */
class NPX_BM_Test_Allowed_Blocks extends WP_UnitTestCase {

	/**
	 * Remove filters added by a test.
	 */
	public function tear_down() {
		remove_all_filters( 'npx_bm_disabled_blocks' );
		remove_all_filters( 'npx_bm_server_side_removal' );
		parent::tear_down();
	}

	/**
	 * Run the allowed-block-types filter the way the editor does.
	 *
	 * @param  bool|string[] $allowed   Incoming value.
	 * @param  string        $post_type Post type being edited ('' for none).
	 * @return bool|string[]
	 */
	private function allowed( $allowed = true, $post_type = '' ) {
		$context = new WP_Block_Editor_Context(
			$post_type ? [ 'post' => self::factory()->post->create_and_get( [ 'post_type' => $post_type ] ) ] : []
		);
		return NPX_Block_Manager::instance()->filter_allowed_block_types( $allowed, $context );
	}

	public function test_nothing_disabled_leaves_the_value_alone() {
		$this->assertTrue( $this->allowed() );
	}

	public function test_disabled_blocks_are_removed_from_all_registered_blocks() {
		NPX_BM_Blocks::save( [ 'core/verse' ] );

		$allowed = $this->allowed();

		$this->assertIsArray( $allowed );
		$this->assertNotContains( 'core/verse', $allowed );
		$this->assertContains( 'core/code', $allowed );
	}

	public function test_an_existing_allow_list_is_narrowed() {
		NPX_BM_Blocks::save( [ 'core/verse' ] );

		$this->assertSame( [ 'core/code' ], $this->allowed( [ 'core/verse', 'core/code' ] ) );
	}

	public function test_a_post_type_only_affects_its_own_editor() {
		NPX_BM_Post_Types::save( 'page', [ 'core/code' ] );

		$this->assertTrue( $this->allowed( true, 'post' ) );
		$this->assertNotContains( 'core/code', $this->allowed( true, 'page' ) );
	}

	public function test_blocks_disabled_by_the_filter_are_removed() {
		add_filter(
			'npx_bm_disabled_blocks',
			static function () {
				return [ 'core/verse' ];
			}
		);

		$this->assertNotContains( 'core/verse', $this->allowed() );
	}

	public function test_paragraph_and_variations_are_never_removed_here() {
		NPX_BM_Blocks::save( [ 'core/paragraph', 'variation;core/embed;youtube' ] );

		$this->assertTrue( $this->allowed() );
	}

	public function test_an_explicit_false_is_kept() {
		NPX_BM_Blocks::save( [ 'core/verse' ] );

		$this->assertFalse( $this->allowed( false ) );
	}

	public function test_it_can_be_turned_off() {
		NPX_BM_Blocks::save( [ 'core/verse' ] );
		add_filter( 'npx_bm_server_side_removal', '__return_false' );

		$this->assertTrue( $this->allowed() );
	}
}
