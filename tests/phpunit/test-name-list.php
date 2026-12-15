<?php
/**
 * Tests for the name-list settings (blocks and patterns).
 *
 * @package npx-block-manager
 */

/**
 * @covers NPX_BM_Name_List
 * @covers NPX_BM_Blocks
 * @covers NPX_BM_Patterns
 */
class NPX_BM_Test_Name_List extends WP_UnitTestCase {

	/**
	 * Remove any filter added by a test.
	 */
	public function tear_down() {
		remove_all_filters( 'npx_bm_disabled_blocks' );
		remove_all_filters( 'npx_bm_disabled_patterns' );
		parent::tear_down();
	}

	public function test_reading_never_writes_the_option() {
		NPX_BM_Blocks::get_disabled();
		NPX_BM_Blocks::get_all_disabled();

		$this->assertFalse( get_option( NPX_BM_OPTION, false ) );
	}

	public function test_save_strips_filtered_names_and_duplicates() {
		add_filter(
			'npx_bm_disabled_blocks',
			static function () {
				return [ 'core/code' ];
			}
		);

		$saved = NPX_BM_Blocks::save( [ 'core/verse', 'core/code', 'core/verse' ] );

		$this->assertSame( [ 'core/verse' ], $saved );
		$this->assertSame( [ 'core/verse' ], get_option( NPX_BM_OPTION ) );
	}

	public function test_get_all_disabled_merges_option_and_filter_without_duplicates() {
		update_option( NPX_BM_OPTION, [ 'core/verse', 'core/code' ], false );
		add_filter(
			'npx_bm_disabled_blocks',
			static function () {
				return [ 'core/code', 'core/pullquote' ];
			}
		);

		$this->assertSame(
			[ 'core/verse', 'core/code', 'core/pullquote' ],
			NPX_BM_Blocks::get_all_disabled()
		);
	}

	public function test_exclude_filtered_is_pure() {
		$this->assertSame(
			[ 'core/verse' ],
			NPX_BM_Blocks::exclude_filtered( [ 'core/verse', 'core/code' ], [ 'core/code' ] )
		);
		$this->assertFalse( get_option( NPX_BM_OPTION, false ) );
	}

	public function test_reset_deletes_the_option() {
		NPX_BM_Blocks::save( [ 'core/verse' ] );
		NPX_BM_Blocks::reset();

		$this->assertFalse( get_option( NPX_BM_OPTION, false ) );
	}

	public function test_only_the_patterns_option_autoloads() {
		NPX_BM_Blocks::save( [ 'core/verse' ] );
		NPX_BM_Patterns::save( [ 'core/some-pattern' ] );

		$autoloaded = wp_load_alloptions( true );

		$this->assertArrayNotHasKey( NPX_BM_OPTION, $autoloaded );
		$this->assertArrayHasKey( NPX_BM_PATTERNS, $autoloaded );
	}
}
