/**
 * NPX Block Manager admin: Patterns tab.
 *
 * Build-free: loaded with wp_enqueue_script, shares state through `window.npxBm`.
 * See docs/ARCHITECTURE.md.
 *
 * @package
 */
( function () {
	'use strict';

	var npxBm = ( window.npxBm = window.npxBm || {} );
	var __ = wp.i18n.__;
	var loc = npxBm.loc;

	/**
	 * Render the Patterns tab UI.
	 *
	 * Patterns arrive already grouped by category, so this only reshapes them
	 * for the shared name-list renderer. Toggles call `npx_bm/pattern`; category
	 * switches call `npx_bm/bulk_process`. The virtual "Pattern sources" items
	 * (core, remote, uncategorized) form their own group without a bulk switch.
	 *
	 * @param {HTMLElement} container - The `#app` element to render into.
	 */
	function renderPatternsTab( container ) {
		var patternCategories = loc.patterns || {};
		var virtualPatterns   = loc.virtualPatterns || [];

		var catOrder  = Object.keys( patternCategories );
		var catTitles = {};
		var groups    = {};
		var allPatterns = [];
		var titles    = {};

		catOrder.forEach( function ( slug ) {
			var patterns = patternCategories[ slug ].patterns || [];
			catTitles[ slug ] = patternCategories[ slug ].label || slug;
			groups[ slug ] = patterns.map( function ( p ) {
				return { name: p.name, title: p.title, category: slug, icon: null };
			} );
			allPatterns.push.apply( allPatterns, patterns );
		} );
		allPatterns.concat( virtualPatterns ).forEach( function ( p ) { titles[ p.name ] = p.title; } );

		npxBm.renderNameListTab( container, {
			id:          'patterns',
			title:       __( 'Block Patterns', 'npx-block-manager' ),
			description: __( 'Select patterns to be removed from the pattern selector.', 'npx-block-manager' ),
			help: [
				__( 'Control which synced and local patterns are available in the pattern picker.', 'npx-block-manager' ),
				__( 'Use category-level toggles to disable or re-enable pattern sets quickly.', 'npx-block-manager' ),
			],
			disabled:    loc.disabledPatterns || [],
			filtered:    loc.filteredPatterns || [],
			countItems:  allPatterns,
			titles,
			catOrder,
			catTitles,
			groups,
			extraGroup: {
				slug:  'global-sources',
				title: __( 'Pattern sources', 'npx-block-manager' ),
				items: virtualPatterns.map( function ( p ) {
					return { name: p.name, title: p.title, category: 'global-sources', icon: null };
				} ),
			},
			tocSwitches: false,
			resetPath:   'npx_bm/patterns_reset/',
			toggle:      { path: 'npx_bm/pattern/', param: 'pattern', responseKey: 'disabled_patterns' },
			bulkType:    'patterns',
			messages: {
				resetTitle:   __( 'Clear all disabled patterns', 'npx-block-manager' ),
				resetConfirm: __( 'Are you sure you want to reset the modified Block Patterns?', 'npx-block-manager' ),
				resetError:   __( 'Error resetting patterns.', 'npx-block-manager' ),
				resetDone:    __( 'Patterns reset.', 'npx-block-manager' ),
				toggleError:  __( 'Error updating pattern.', 'npx-block-manager' ),
				toggleDone:   __( 'Pattern updated.', 'npx-block-manager' ),
				bulkError:    __( 'Error updating category.', 'npx-block-manager' ),
				bulkDone:     __( 'Category updated.', 'npx-block-manager' ),
			},
		} );
	}

	/* ---- Register with the app entry point ---- */
	npxBm.tabs.patterns = renderPatternsTab;
} )();
