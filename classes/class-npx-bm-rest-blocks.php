<?php
/**
 * REST controller for disabled blocks.
 *
 * @package npx-block-manager
 */

/**
 * Endpoints: POST /toggle and POST /blocks_reset.
 *
 * @since 1.1
 */
class NPX_BM_REST_Blocks extends NPX_BM_REST_Name_List_Controller {

	const LIST_CLASS   = 'NPX_BM_Blocks';
	const ITEM_PARAM   = 'block';
	const RESPONSE_KEY = 'disabled_blocks';
	const TOGGLE_PATH  = '/toggle';
	const RESET_PATH   = '/blocks_reset';

	/**
	 * Translated message for a completed toggle.
	 *
	 * @since 1.1
	 * @param  string $title   Display title of the block.
	 * @param  bool   $disable True when disabled, false when enabled.
	 * @return string
	 */
	protected function toggle_message( $title, $disable ) {
		return $disable
			/* translators: %s: block title. */
			? sprintf( __( '%s block disabled', 'npx-block-manager' ), $title )
			/* translators: %s: block title. */
			: sprintf( __( '%s block enabled', 'npx-block-manager' ), $title );
	}

	/**
	 * Translated message for a completed reset.
	 *
	 * @since 1.1
	 * @return string
	 */
	protected function reset_message() {
		return __( 'All blocks reset successfully.', 'npx-block-manager' );
	}
}
