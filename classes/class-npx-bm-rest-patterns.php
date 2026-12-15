<?php
/**
 * REST controller for disabled patterns.
 *
 * @package npx-block-manager
 */

/**
 * Endpoints: POST /pattern and POST /patterns_reset. The pattern name can also
 * be one of the reserved `npx_bm/...-patterns` virtual patterns.
 *
 * @since 1.1
 */
class NPX_BM_REST_Patterns extends NPX_BM_REST_Name_List_Controller {

	const LIST_CLASS   = 'NPX_BM_Patterns';
	const ITEM_PARAM   = 'pattern';
	const RESPONSE_KEY = 'disabled_patterns';
	const TOGGLE_PATH  = '/pattern';
	const RESET_PATH   = '/patterns_reset';

	/**
	 * Translated message for a completed toggle.
	 *
	 * @since 1.1
	 * @param  string $title   Display title of the pattern.
	 * @param  bool   $disable True when disabled, false when enabled.
	 * @return string
	 */
	protected function toggle_message( $title, $disable ) {
		return $disable
			/* translators: %s: pattern title. */
			? sprintf( __( '%s pattern disabled', 'npx-block-manager' ), $title )
			/* translators: %s: pattern title. */
			: sprintf( __( '%s pattern enabled', 'npx-block-manager' ), $title );
	}

	/**
	 * Translated message for a completed reset.
	 *
	 * @since 1.1
	 * @return string
	 */
	protected function reset_message() {
		return __( 'All patterns reset successfully.', 'npx-block-manager' );
	}
}
