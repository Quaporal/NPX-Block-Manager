<?php
/**
 * Tests for the schema upgrader.
 *
 * @package npx-block-manager
 */

/**
 * @covers NPX_BM_Upgrader
 */
class NPX_BM_Test_Upgrader extends WP_UnitTestCase {

	public function test_upgrade_turns_autoload_off_and_records_the_version() {
		add_option( NPX_BM_OPTION, [ 'core/verse' ], '', true );
		add_option( NPX_BM_CATEGORIES, [], '', true );
		delete_option( NPX_BM_Upgrader::VERSION_OPTION );

		NPX_BM_Upgrader::maybe_upgrade();

		$autoloaded = wp_load_alloptions( true );
		$this->assertArrayNotHasKey( NPX_BM_OPTION, $autoloaded );
		$this->assertArrayNotHasKey( NPX_BM_CATEGORIES, $autoloaded );
		$this->assertSame( NPX_BM_Upgrader::DB_VERSION, (int) get_option( NPX_BM_Upgrader::VERSION_OPTION ) );
	}

	public function test_upgrade_is_skipped_when_up_to_date() {
		update_option( NPX_BM_Upgrader::VERSION_OPTION, NPX_BM_Upgrader::DB_VERSION, false );
		add_option( NPX_BM_OPTION, [ 'core/verse' ], '', true );

		NPX_BM_Upgrader::maybe_upgrade();

		$this->assertArrayHasKey( NPX_BM_OPTION, wp_load_alloptions( true ) );
	}
}
