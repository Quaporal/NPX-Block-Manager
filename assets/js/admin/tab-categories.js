/**
 * NPX Block Manager admin: Categories tab.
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
	var el = npxBm.el;
	var apiFetch = npxBm.apiFetch;
	var createResetButton = npxBm.createResetButton;
	var withSpin = npxBm.withSpin;
	var buildHeader = npxBm.buildHeader;
	var notify = npxBm.notify;
	var networkError = npxBm.networkError;
	var renderIcon = npxBm.renderIcon;
	var getVisibleBlocks = npxBm.getVisibleBlocks;
	var getSortedCategories = npxBm.getSortedCategories;
	var applyFilteredCategories = npxBm.applyFilteredCategories;
	var buildSidebar = npxBm.buildSidebar;
	var handleSearch = npxBm.handleSearch;
	var loc = npxBm.loc;

	/* ------------------------------------------------------------------ */
	/*  CATEGORIES TAB                                                      */
	/* ------------------------------------------------------------------ */

	/**
	 * Render the Categories tab UI.
	 *
	 * Shows each non-disabled block with a category dropdown selector.
	 * Changing the dropdown calls the `npx_bm/category_update` API to add or
	 * remove a category override. The sidebar legend shows Default/Updated/Filtered
	 * counts instead of the usual Active/Disabled/Filtered.
	 *
	 * @param {HTMLElement} container - The `#app` element to render into.
	 */
	function renderCategoriesTab( container ) {
		var blockCategories  = ( loc.blockCategories  || [] ).slice();
		var filteredCats     = ( loc.filteredCategories || [] ).slice();
		var disabledBlocksAll = loc.disabledBlocksAll || [];

		if ( wp.blockLibrary && ! wp.blocks.getBlockType( 'core/paragraph' ) ) { wp.blockLibrary.registerCoreBlocks(); }

		var rawBlocks  = getVisibleBlocks( null );
		var allBlocks  = applyFilteredCategories( rawBlocks );

		var wpCats = getSortedCategories();

		// Blocks that are NOT globally disabled (main list).
		var visibleBlocks = allBlocks.filter( function ( b ) {
			return disabledBlocksAll.indexOf( b.name ) === -1;
		} );

		function isUpdated( blockName ) {
			return blockCategories.some( function ( c ) { return c.block === blockName; } );
		}
		function isFiltered( blockName ) {
			return filteredCats.some( function ( c ) { return c.block === blockName; } );
		}

		var updatedCount  = visibleBlocks.filter( function ( b ) { return isUpdated( b.name ); } ).length;

		// ---- Header ----
		var resetBtn = createResetButton(
			__( 'Reset all block categories', 'npx-block-manager' ),
			__( 'Reset', 'npx-block-manager' ),
			! blockCategories.length
		);
		resetBtn.addEventListener( 'click', function () {
			if ( ! window.confirm( __( 'Reset all block categories to their defaults?', 'npx-block-manager' ) ) ) { return; }
			withSpin( resetBtn, apiFetch( 'npx_bm/category_reset/' ) ).then( function ( data ) {
				if ( ! data || ! data.success ) {
					notify( ( data && data.msg ) || __( 'Error resetting categories.', 'npx-block-manager' ), false );
					return;
				}
				window.location.reload();
			} ).catch( function () {
				notify( __( 'Error resetting categories.', 'npx-block-manager' ), false );
			} );
		} );

		var header = buildHeader( {
			title: __( 'Block Categories', 'npx-block-manager' ),
			description: __( 'Organize the block inserter by modifying the category of each block.', 'npx-block-manager' ),
			buttons: [ resetBtn ],
		} );

		// ---- Sidebar ----
		var filteredCount = visibleBlocks.filter( function ( b ) { return isFiltered( b.name ); } ).length;
		var sidebarCtrl = buildSidebar( {
			activeCount:   visibleBlocks.length - updatedCount - filteredCount,
			disabledCount: updatedCount,
			filteredCount,
			catOrder:      wpCats.map( function ( c ) { return c.slug; } ),
			catTitles:     wpCats.reduce( function ( m, c ) { m[ c.slug ] = c.title; return m; }, {} ),
			onSearch ( t ) { handleSearch( t, blocksEl ); },
			id:            'categories',
			help: {
				paragraphs: [
					__( 'The Block Categories tab lets you move blocks into categories that better match your editorial workflow.', 'npx-block-manager' ),
					__( 'Changes apply in the inserter UI.', 'npx-block-manager' ),
				],
			},
		} );
		// Relabel the legend entries for categories context.
		var legendItems = sidebarCtrl.sidebar.querySelectorAll( '.npx-bm-legend' );
		if ( legendItems[0] ) { legendItems[0].lastChild.textContent = __( 'Default', 'npx-block-manager' ); }
		if ( legendItems[1] ) { legendItems[1].lastChild.textContent = __( 'Updated', 'npx-block-manager' ); }
		if ( legendItems[2] ) { legendItems[2].lastChild.textContent = __( 'Filtered', 'npx-block-manager' ); }

		// ---- Block list (category tab uses flat list with select dropdowns) ----
		var blocksEl = el( 'div', { className: 'npx-bm-blocks categories' } );

		// All blocks get a flat list inside a single `.npx-bm-block-list.categories` div.
		var list = el( 'div', { className: 'npx-bm-block-list categories' } );

		visibleBlocks.forEach( function ( block ) {
			var updated  = isUpdated( block.name );
			var filtered = isFiltered( block.name );

			var item = el( 'div', {
				className: 'item npx-bm-category' +
					( updated ? ' updated' : '' ) +
					( filtered ? ' filtered' : '' ),
				'data-id':    block.name,
				'data-title': block.title || block.name,
			} );

			// Current category for this block.
			var current = block.category || 'uncategorized';
			var match   = blockCategories.find( function ( c ) { return c.block === block.name; } );
			if ( match ) { current = match.cat; }
			var original = block.category || 'uncategorized';

			var iconWrap = el( 'div', { className: 'icon' } );
			iconWrap.innerHTML = renderIcon( block );

			var nameSpan = el( 'span' );
			nameSpan.textContent = block.name;
			var p = el( 'p', { title: block.title } );
			p.textContent = block.title || block.name;
			p.appendChild( nameSpan );

			var catWrap = el( 'div', { className: 'npx-bm-category-wrap' }, [ iconWrap, p ] );

			// Select dropdown.
			var select = el( 'select', {
				id: 'select-' + block.name,
				'data-original': original,
				disabled: filtered ? 'disabled' : null,
			} );
			wpCats.forEach( function ( cat ) {
				var opt = el( 'option', { value: cat.slug } );
				opt.textContent = cat.title;
				if ( cat.slug === current ) { opt.selected = true; }
				select.appendChild( opt );
			} );

			select.addEventListener( 'change', function () {
				var newCat  = select.value;
				var prevCat = current;
				var type    = newCat === original ? 'remove' : 'add';
				apiFetch( 'npx_bm/category_update/', {
					type, block: block.name,
					title: block.title || block.name, category: newCat,
				} ).then( function ( data ) {
					if ( data && data.success && data.categories ) {
						current = newCat;
						blockCategories.length = 0;
						data.categories.forEach( function ( c ) { blockCategories.push( c ); } );
						var upd = isUpdated( block.name );
						item.classList.toggle( 'updated', upd );
						var t = visibleBlocks.filter( function ( b ) { return isUpdated( b.name ); } ).length;
						sidebarCtrl.updateCounts(
							visibleBlocks.length - t - filteredCount,
							t, filteredCount
						);
						notify( data.msg || __( 'Category updated.', 'npx-block-manager' ), true );
						if ( blockCategories.length ) {
							resetBtn.removeAttribute( 'disabled' );
						}
					} else {
						select.value = prevCat;
						notify( ( data && data.msg ) || __( 'Error updating category.', 'npx-block-manager' ), false );
					}
				} ).catch( function () {
					select.value = prevCat;
					networkError();
				} );
			} );

			var label = el( 'label', { htmlFor: 'select-' + block.name, className: 'offscreen' } );
			label.textContent = __( 'Update block category', 'npx-block-manager' );

			var switchWrap = el( 'div', { className: 'npx-bm-category-wrap category-switch' }, [ label, select ] );
			item.appendChild( catWrap );
			item.appendChild( switchWrap );
			list.appendChild( item );
		} );

		blocksEl.appendChild( list );

		var wrapper = el( 'div', { className: 'npx-bm-block-list-wrapper categories' },
			el( 'div', { className: 'npx-bm-container' }, [ sidebarCtrl.sidebar, blocksEl ] )
		);

		container.appendChild( header );
		container.appendChild( wrapper );
	}

	/* ---- Register with the app entry point ---- */
	npxBm.tabs.categories = renderCategoriesTab;
} )();
