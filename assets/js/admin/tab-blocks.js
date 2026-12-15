/**
 * NPX Block Manager admin: Blocks tab.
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
	var getVisibleBlocks = npxBm.getVisibleBlocks;
	var expandVariations = npxBm.expandVariations;
	var getSortedCategories = npxBm.getSortedCategories;
	var groupByCategory = npxBm.groupByCategory;
	var applyFilteredCategories = npxBm.applyFilteredCategories;
	var loc = npxBm.loc;

	/**
	 * Render the Blocks tab UI.
	 *
	 * Collects every registered block (with custom categories applied and
	 * variations expanded) and hands it to the shared name-list renderer.
	 * Toggles call `npx_bm/toggle`, category switches call `npx_bm/bulk_process`.
	 *
	 * @param {HTMLElement} container - The `#app` element to render into.
	 */
	function renderBlocksTab( container ) {
		// Register core blocks only if they haven't been registered yet.
		if ( wp.blockLibrary && ! wp.blocks.getBlockType( 'core/paragraph' ) ) { wp.blockLibrary.registerCoreBlocks(); }

		var allBlocks = expandVariations( applyFilteredCategories( getVisibleBlocks( null ) ) );

		var catTitles = {};
		var catOrder  = [];
		getSortedCategories().forEach( function ( c ) { catTitles[ c.slug ] = c.title; catOrder.push( c.slug ); } );

		var titles = {};
		allBlocks.forEach( function ( b ) { titles[ b.name ] = b.title || b.name; } );

		npxBm.renderNameListTab( container, {
			id:          'blocks',
			title:       __( 'Blocks', 'npx-block-manager' ),
			description: __( 'Remove unwanted blocks from the block inserter.', 'npx-block-manager' ),
			help: [
				__( 'Toggle blocks on or off to control what appears in the block inserter.', 'npx-block-manager' ),
				__( 'Use category switches for bulk updates.', 'npx-block-manager' ),
			],
			disabled:    loc.disabledBlocks || [],
			filtered:    loc.filteredBlocks || [],
			countItems:  allBlocks,
			titles,
			catOrder,
			catTitles,
			groups:      groupByCategory( allBlocks, catOrder ),
			tocSwitches: true,
			resetPath:   'npx_bm/blocks_reset/',
			toggle:      { path: 'npx_bm/toggle/', param: 'block', responseKey: 'disabled_blocks' },
			bulkType:    'blocks',
			messages: {
				resetTitle:   __( 'Clear all disabled blocks', 'npx-block-manager' ),
				resetConfirm: __( 'Are you sure you want to reset and activate all currently disabled blocks?', 'npx-block-manager' ),
				resetError:   __( 'Error resetting blocks.', 'npx-block-manager' ),
				resetDone:    __( 'Blocks reset.', 'npx-block-manager' ),
				toggleError:  __( 'Error updating block.', 'npx-block-manager' ),
				toggleDone:   __( 'Block updated.', 'npx-block-manager' ),
				bulkError:    __( 'Error updating category.', 'npx-block-manager' ),
				bulkDone:     __( 'Category updated.', 'npx-block-manager' ),
			},
		} );
	}

	/* ---- Register with the app entry point ---- */
	npxBm.tabs.blocks = renderBlocksTab;
} )();
