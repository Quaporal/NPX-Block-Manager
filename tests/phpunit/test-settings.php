<?php
/**
 * Tests for category overrides and per-post-type settings.
 *
 * @package npx-block-manager
 */

/**
 * @covers NPX_BM_Categories
 * @covers NPX_BM_Post_Types
 */
class NPX_BM_Test_Settings extends WP_UnitTestCase {

	/**
	 * Remove any filter added by a test.
	 */
	public function tear_down() {
		remove_all_filters( 'npx_bm_block_categories' );
		remove_all_filters( 'npx_bm_post_types' );
		parent::tear_down();
	}

	public function test_category_save_drops_blocks_covered_by_the_filter() {
		add_filter(
			'npx_bm_block_categories',
			static function () {
				return [
					[
						'block' => 'core/code',
						'cat'   => 'text',
					],
				];
			}
		);

		$saved = NPX_BM_Categories::save(
			[
				[
					'block' => 'core/code',
					'cat'   => 'design',
				],
				[
					'block' => 'core/verse',
					'cat'   => 'design',
				],
			]
		);

		$this->assertCount( 1, $saved );
		$this->assertSame( 'core/verse', $saved[0]['block'] );
	}

	public function test_post_type_save_merges_and_deduplicates() {
		NPX_BM_Post_Types::save( 'post', [ 'core/verse', 'core/verse' ] );
		NPX_BM_Post_Types::save( 'page', [ 'core/code' ] );

		$this->assertSame( [ 'core/verse' ], NPX_BM_Post_Types::get_for_post_type( 'post' ) );
		$this->assertSame( [ 'core/code' ], NPX_BM_Post_Types::get_for_post_type( 'page' ) );
	}

	public function test_post_type_reset_clears_one_or_all() {
		NPX_BM_Post_Types::save( 'post', [ 'core/verse' ] );
		NPX_BM_Post_Types::save( 'page', [ 'core/code' ] );

		NPX_BM_Post_Types::reset( 'post' );
		$this->assertSame( [], NPX_BM_Post_Types::get_for_post_type( 'post' ) );
		$this->assertSame( [ 'core/code' ], NPX_BM_Post_Types::get_for_post_type( 'page' ) );

		NPX_BM_Post_Types::reset();
		$this->assertSame( [], NPX_BM_Post_Types::get_all() );
	}

	public function test_manageable_post_types_use_the_block_editor_and_skip_internals() {
		$names = wp_list_pluck( NPX_BM_Post_Types::get_manageable(), 'name' );

		$this->assertContains( 'post', $names );
		$this->assertContains( 'page', $names );
		$this->assertNotContains( 'attachment', $names );
		$this->assertNotContains( 'wp_block', $names );
		$this->assertNotContains( 'wp_navigation', $names );
	}

	public function test_manageable_post_types_are_filterable() {
		add_filter(
			'npx_bm_post_types',
			static function ( $types ) {
				return array_values(
					array_filter(
						$types,
						static function ( $type ) {
							return 'page' !== $type['name'];
						}
					)
				);
			}
		);

		$this->assertNotContains( 'page', wp_list_pluck( NPX_BM_Post_Types::get_manageable(), 'name' ) );
	}

	public function test_save_visible_drops_unknown_slugs() {
		$kept = NPX_BM_Post_Types::save_visible( [ 'post', 'not_a_post_type' ] );

		$this->assertSame( [ 'post' ], $kept );
		$this->assertSame( [ 'post' ], get_option( NPX_BM_VISIBLE_POST_TYPES ) );
	}

	public function test_save_visible_with_nothing_valid_changes_nothing() {
		NPX_BM_Post_Types::save_visible( [ 'post' ] );

		$kept = NPX_BM_Post_Types::save_visible( [ 'not_a_post_type' ] );

		$this->assertSame( [], $kept );
		$this->assertSame( [ 'post' ], get_option( NPX_BM_VISIBLE_POST_TYPES ) );
	}

	public function test_selecting_every_post_type_clears_the_option() {
		NPX_BM_Post_Types::save_visible( [ 'post' ] );

		NPX_BM_Post_Types::save_visible( wp_list_pluck( NPX_BM_Post_Types::get_manageable(), 'name' ) );

		$this->assertFalse( get_option( NPX_BM_VISIBLE_POST_TYPES, false ) );
	}
}
