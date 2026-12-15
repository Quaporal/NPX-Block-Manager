/**
 * NPX Block Manager — block editor integration.
 *
 * Runs inside every block editor screen (post, page, site editor, widgets).
 * Reads the disabled blocks and category overrides injected by PHP via
 * wp_localize_script, then applies them:
 *
 *   1. **Category overrides** — Moves blocks to different categories in the
 *      inserter by hooking into `blocks.registerBlockType`.
 *   2. **Block disabling** — Unregisters disabled blocks and block variations
 *      after DOM ready via `wp.blocks.unregisterBlockType/Variation`.
 *
 * Disabled patterns are unregistered server-side (see NPX_BM_Patterns).
 *
 * Data format for variations: 'variation;<parentBlockName>;<variationName>'
 * (e.g. 'variation;core/embed;youtube'). These are split and passed to
 * `wp.blocks.unregisterBlockVariation()`.
 *
 * Note: core/paragraph is never unregistered as it is required by the editor.
 *
 * Globals provided by WordPress before this script runs:
 *   wp.blocks      (wp-blocks)      — Block type registry.
 *   wp.domReady    (wp-dom-ready)   — DOM-ready callback.
 *   wp.hooks       (wp-hooks)       — Hook/filter system.
 *   npx_bm_editor                   — Localized data from PHP.
 */
( function () {
	'use strict';

	// The localized global is named by PHP (wp_localize_script).
	// eslint-disable-next-line camelcase
	var data       = npx_bm_editor;
	var blocks     = data.blocks     || [];
	var categories = data.categories || [];

	/* ------------------------------------------------------------------ */
	/*  Category overrides                                                  */
	/*  Each entry: { "block/name": "new-category-slug" }                  */
	/* ------------------------------------------------------------------ */

	if ( categories && categories.length ) {
		var categoryMap = {};

		categories.forEach( function ( entry ) {
			var values = Object.values( entry );
			categoryMap[ values[ 0 ] ] = values[ 1 ];
		} );

		wp.hooks.addFilter(
			'blocks.registerBlockType',
			'npx_bm/filter-blocks',
			function ( settings, name ) {
				if ( categoryMap[ name ] ) {
					settings.category = categoryMap[ name ];
					settings.npx_bm   = true;
				}
				return settings;
			}
		);
	}

	/* ------------------------------------------------------------------ */
	/*  Disable blocks and block variations                                 */
	/* ------------------------------------------------------------------ */

	wp.domReady( function () {
		if ( ! blocks || ! blocks.length ) {
			return;
		}

		blocks.forEach( function ( blockName ) {
			// Variation entries use the format "variation;<blockName>;<variationName>"
			if ( blockName.indexOf( 'variation;' ) === 0 ) {
				var parts = blockName.split( ';' );
				if ( parts.length === 3 ) {
					wp.blocks.unregisterBlockVariation( parts[ 1 ], parts[ 2 ] );
				}
				return;
			}

			// Never unregister core/paragraph — it is required by the editor.
			if ( blockName === 'core/paragraph' ) {
				return;
			}

			if ( wp.blocks.getBlockType( blockName ) !== undefined ) {
				wp.blocks.unregisterBlockType( blockName );
			}
		} );
	} );

} )();
