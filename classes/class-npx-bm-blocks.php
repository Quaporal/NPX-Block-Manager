<?php
/**
 * Disabled-blocks settings.
 *
 * @package npx-block-manager
 */

/**
 * Globally disabled blocks and block variations.
 *
 * Stored in `npx_bm_disabled_blocks`; code can add more through the
 * `npx_bm_disabled_blocks` filter. Variations use the compound name
 * `variation;<block>;<variation>`. See NPX_BM_Name_List for the behaviour.
 *
 * @since 1.0
 */
class NPX_BM_Blocks extends NPX_BM_Name_List {

	const OPTION = NPX_BM_OPTION;
	const FILTER = 'npx_bm_disabled_blocks';
}
