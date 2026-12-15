/**
 * NPX Block Manager admin: Post Types tab (per-post-type block restrictions).
 *
 * The hanging tab bar and the visibility panel live in post-types-tabbar.js and
 * post-types-panel.js.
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
	var sprintf = wp.i18n.sprintf;
	var escHtml = npxBm.escHtml;
	var el = npxBm.el;
	var apiFetch = npxBm.apiFetch;
	var createResetButton = npxBm.createResetButton;
	var buildHeader = npxBm.buildHeader;
	var notify = npxBm.notify;
	var networkError = npxBm.networkError;
	var createPostTypeTabBar = npxBm.createPostTypeTabBar;
	var createVisibilityPanel = npxBm.createVisibilityPanel;
	var getVisibleBlocks = npxBm.getVisibleBlocks;
	var expandVariations = npxBm.expandVariations;
	var getSortedCategories = npxBm.getSortedCategories;
	var groupByCategory = npxBm.groupByCategory;
	var updateCategoryHeading = npxBm.updateCategoryHeading;
	var setItemOff = npxBm.setItemOff;
	var withSpin = npxBm.withSpin;
	var buildSidebar = npxBm.buildSidebar;
	var renderBlockGroup = npxBm.renderBlockGroup;
	var handleSearch = npxBm.handleSearch;
	var loc = npxBm.loc;

	/* ------------------------------------------------------------------ */
	/*  POST TYPES TAB                                                      */
	/* ------------------------------------------------------------------ */

	/**
	 * Render the Post Types tab UI.
	 *
	 * Shows per-post-type block restrictions. Sub-tabs let the user switch
	 * between post types (e.g. Posts, Pages, custom types); the block grid is
	 * rebuilt on each switch. Blocks already globally disabled are excluded.
	 * Toggles use optimistic UI: the DOM updates immediately and the API call
	 * fires in the background via `npx_bm/post_type_save`. On failure the
	 * change is reverted. Category bulk toggles call the same endpoint.
	 *
	 * @param {HTMLElement} container - The `#app` element to render into.
	 */
	function renderPostTypesTab( container ) {
		var allPostTypes   = ( loc.postTypes      || [] ).slice();
		var postTypes      = allPostTypes.filter( function ( pt ) { return pt.visible !== false; } );
		var ptBlocks       = loc.postTypeBlocks   || {};
		var globalDisabled = loc.disabledBlocksAll || [];

		var currentPt  = null;
		var ptDisabled = {};

		// Initialize a disabled-blocks Set for every manageable post type, including hidden ones.
		allPostTypes.forEach( function ( pt ) {
			ptDisabled[ pt.name ] = new Set( ptBlocks[ pt.name ] || [] );
		} );

		// Register core blocks if not yet registered.
		if ( wp.blockLibrary && ! wp.blocks.getBlockType( 'core/paragraph' ) ) {
			wp.blockLibrary.registerCoreBlocks();
		}

		// Get visible blocks, excluding globally disabled ones (they are irrelevant here).
		var allBlocks = expandVariations( getVisibleBlocks( globalDisabled ) );

		var wpCats     = getSortedCategories();
		var catTitleMap = {};
		var catOrder   = [];
		wpCats.forEach( function ( c ) { catTitleMap[ c.slug ] = c.title; catOrder.push( c.slug ); } );

		var grouped        = groupByCategory( allBlocks, catOrder );
		var activeCatOrder = catOrder.filter( function ( c ) { return grouped[ c ] && grouped[ c ].length; } );

		// ---- Count helpers ----

		function countTotals() {
			if ( ! currentPt ) { return { active: 0, disabled: 0, filtered: globalDisabled.length }; }
			var dis = allBlocks.filter( function ( b ) { return ptDisabled[ currentPt ].has( b.name ); } ).length;
			return { active: allBlocks.length - dis, disabled: dis, filtered: globalDisabled.length };
		}

		function updateResetBtn() {
			if ( currentPt && ptDisabled[ currentPt ] && ptDisabled[ currentPt ].size > 0 ) {
				resetBtn.removeAttribute( 'disabled' );
			} else {
				resetBtn.setAttribute( 'disabled', 'disabled' );
			}
			var anyDisabled = allPostTypes.some( function ( pt ) {
				return ptDisabled[ pt.name ] && ptDisabled[ pt.name ].size > 0;
			} );
			if ( anyDisabled ) {
				resetAllBtn.removeAttribute( 'disabled' );
			} else {
				resetAllBtn.setAttribute( 'disabled', 'disabled' );
			}
		}

		// ---- Header ----

		// Hanging, scrollable tab bar (see post-types-tabbar.js).
		var tabBar = createPostTypeTabBar( function ( slug ) { switchPt( slug ); } );

		var resetBtn = createResetButton(
			__( 'Reset all disabled blocks for the selected post type', 'npx-block-manager' ),
			__( 'Reset', 'npx-block-manager' ),
			true
		);
		resetBtn.addEventListener( 'click', function () {
			if ( ! currentPt ) { return; }
			var currentLabel = ( allPostTypes.find( function ( pt ) { return pt.name === currentPt; } ) || {} ).label || currentPt;
			if ( ! window.confirm(
				/* translators: %s: post type name, e.g. "Posts". */
				sprintf( __( 'Reset all disabled blocks for \u201c%s\u201d?', 'npx-block-manager' ), currentLabel )
			) ) { return; }
			withSpin( resetBtn, apiFetch( 'npx_bm/post_type_reset', { post_type: currentPt } ) )
				.then( function ( data ) {
					if ( data && data.success ) {
						ptDisabled[ currentPt ] = new Set();
						renderBlocks();
						updateResetBtn();
						notify( __( 'Post type reset.', 'npx-block-manager' ), true );
					} else {
						notify( ( data && data.msg ) || __( 'Error resetting.', 'npx-block-manager' ), false );
					}
				} )
				.catch( networkError );
		} );

		var resetAllBtn = createResetButton(
			__( 'Reset disabled blocks for every post type', 'npx-block-manager' ),
			__( 'Reset all', 'npx-block-manager' ),
			true
		);
		resetAllBtn.addEventListener( 'click', function () {
			if ( ! window.confirm( __( 'Reset all disabled blocks for every post type?', 'npx-block-manager' ) ) ) { return; }
			withSpin( resetAllBtn, apiFetch( 'npx_bm/post_type_reset', { all: true } ) )
				.then( function ( data ) {
					if ( data && data.success ) {
						allPostTypes.forEach( function ( pt ) { ptDisabled[ pt.name ] = new Set(); } );
						renderBlocks();
						updateResetBtn();
						notify( __( 'All post types reset.', 'npx-block-manager' ), true );
					} else {
						notify( ( data && data.msg ) || __( 'Error resetting.', 'npx-block-manager' ), false );
					}
				} )
				.catch( networkError );
		} );

		// Visibility panel (see post-types-panel.js).
		var visibility = createVisibilityPanel(
			function () { return allPostTypes; },
			function ( updated ) {
				allPostTypes = updated;
				postTypes = allPostTypes.filter( function ( pt ) { return pt.visible !== false; } );
				tabBar.setTabs( postTypes );
				var stillThere = postTypes.some( function ( pt ) { return pt.name === currentPt; } );
				switchPt( stillThere ? currentPt : postTypes[ 0 ].name );
			}
		);

		var header = buildHeader( {
			title: __( 'Post Types', 'npx-block-manager' ),
			description: __( 'Restrict blocks per post type. Disabled blocks are hidden from editors of that post type only.', 'npx-block-manager' ),
			buttons: [ resetBtn, resetAllBtn, visibility.button ],
			afterButtons: [ visibility.panel ],
			afterContent: [ tabBar.element ],
		} );

		// ---- Block grid container ----
		var blocksEl = el( 'div', { className: 'npx-bm-blocks' } );

		// ---- Sidebar ----
		var totals      = countTotals();
		var sidebarCtrl = buildSidebar( {
			activeCount:   totals.active,
			disabledCount: totals.disabled,
			filteredCount: totals.filtered,
			catOrder:      activeCatOrder,
			catTitles:     catTitleMap,
			onSearch ( t ) { handleSearch( t, blocksEl ); },
			id:            'post-types',
			help: {
				paragraphs: [
					__( 'Post Type rules apply only to editors of the selected content type.', 'npx-block-manager' ),
					__( 'Use this when different teams need different block sets for posts, pages, or custom types.', 'npx-block-manager' ),
				],
			},
			onBulkCat ( slug, sw ) {
				var groupEl = document.getElementById( 'block-' + slug );
				if ( ! groupEl ) { return; }
				onBulk( groupEl, sw.dataset.state === 'active' ? 'disable' : 'enable', sw );
			},
			getCatState ( slug ) {
				if ( ! currentPt ) { return false; }
				var blocks = grouped[ slug ] || [];
				return blocks.length > 0 && blocks.every( function ( b ) {
					return ptDisabled[ currentPt ].has( b.name );
				} );
			},
		} );

		// ---- Toggle single block (optimistic UI) ----

		function onToggle( blockName, btn, groupEl ) {
			if ( btn.classList.contains( 'loading' ) ) { return; }
			btn.classList.add( 'loading' );

			var wasOff = ptDisabled[ currentPt ].has( blockName );

			// Optimistic update.
			if ( wasOff ) { ptDisabled[ currentPt ].delete( blockName ); }
			else          { ptDisabled[ currentPt ].add( blockName ); }

			var nowOff = ptDisabled[ currentPt ].has( blockName );
			setItemOff( btn, nowOff );
			updateCategoryHeading( groupEl );
			var t = countTotals();
			sidebarCtrl.updateCounts( t.active, t.disabled, t.filtered );
			updateResetBtn();

			apiFetch( 'npx_bm/post_type_save', { post_type: currentPt, blocks: Array.from( ptDisabled[ currentPt ] ) } )
				.then( function ( data ) {
					btn.classList.remove( 'loading' );
					if ( ! data.success ) {
						// Revert on server error.
						if ( wasOff ) { ptDisabled[ currentPt ].add( blockName ); }
						else          { ptDisabled[ currentPt ].delete( blockName ); }
						setItemOff( btn, wasOff );
						updateCategoryHeading( groupEl );
						var r = countTotals();
						sidebarCtrl.updateCounts( r.active, r.disabled, r.filtered );
						updateResetBtn();
						notify( data.msg || __( 'Error saving.', 'npx-block-manager' ), false );
					} else {
						notify( data.msg || __( 'Post type block updated.', 'npx-block-manager' ), true );
					}
				} )
				.catch( function () {
					btn.classList.remove( 'loading' );
					// Revert on network error.
					if ( wasOff ) { ptDisabled[ currentPt ].add( blockName ); }
					else          { ptDisabled[ currentPt ].delete( blockName ); }
					setItemOff( btn, wasOff );
					updateCategoryHeading( groupEl );
					var r = countTotals();
					sidebarCtrl.updateCounts( r.active, r.disabled, r.filtered );
					updateResetBtn();
					networkError();
				} );
		}

		// ---- Bulk toggle category ----

		function onBulk( groupEl, direction ) {
			if ( ! currentPt ) { return; }
			var listEl = groupEl.querySelector( '.npx-bm-block-list' );
			var items  = listEl.querySelectorAll( '.item' );
			if ( ! items.length ) { return; }

			listEl.classList.add( 'loading' );

			items.forEach( function ( item ) {
				var name = item.dataset.id;
				if ( direction === 'disable' ) { ptDisabled[ currentPt ].add( name ); }
				else                           { ptDisabled[ currentPt ].delete( name ); }
				var off = ptDisabled[ currentPt ].has( name );
				setItemOff( item, off );
			} );

			updateCategoryHeading( groupEl );
			var t = countTotals();
			sidebarCtrl.updateCounts( t.active, t.disabled, t.filtered );
			updateResetBtn();

			apiFetch( 'npx_bm/post_type_save', { post_type: currentPt, blocks: Array.from( ptDisabled[ currentPt ] ) } )
				.then( function ( data ) {
					listEl.classList.remove( 'loading' );
					notify(
						( data && data.success ) ? __( 'Category updated.', 'npx-block-manager' ) : ( ( data && data.msg ) || __( 'Error saving.', 'npx-block-manager' ) ),
						!! ( data && data.success )
					);
				} )
				.catch( function () {
					listEl.classList.remove( 'loading' );
					networkError();
				} );
		}

		// ---- Render block grid for current post type ----

		function renderBlocks() {
			blocksEl.innerHTML = '';
			if ( ! currentPt || ! allBlocks.length ) {
				blocksEl.innerHTML = '<div style="padding:24px 20px;color:#888;font-size:13px;">' + escHtml( __( 'No blocks available.', 'npx-block-manager' ) ) + '</div>';
				return;
			}

			var disabled = ptDisabled[ currentPt ];

			activeCatOrder.forEach( function ( cat ) {
				var blocks = grouped[ cat ];
				if ( ! blocks || ! blocks.length ) { return; }
				blocksEl.appendChild(
					renderBlockGroup( cat, catTitleMap[ cat ] || cat, blocks, disabled, [], onToggle, onBulk )
				);
			} );

			var t = countTotals();
			sidebarCtrl.updateCounts( t.active, t.disabled, t.filtered );
			sidebarCtrl.refreshToc();
		}

		// ---- Switch post type ----

		function switchPt( ptName ) {
			currentPt = ptName;
			tabBar.setActive( ptName );
			updateResetBtn();
			renderBlocks();
		}

		tabBar.setTabs( postTypes );

		// ---- Assemble layout ----

		var wrapper = el( 'div', { className: 'npx-bm-block-list-wrapper npx-bm-block-list-wrapper--post-types' },
			el( 'div', { className: 'npx-bm-container' }, [
				sidebarCtrl.sidebar, blocksEl,
			] )
		);

		container.appendChild( header );
		container.appendChild( wrapper );

		// Activate first post type, or show empty state.
		if ( postTypes.length ) {
			switchPt( postTypes[ 0 ].name );
		} else {
			blocksEl.innerHTML = '<div style="padding:24px 20px;color:#888;font-size:13px;">' + escHtml( __( 'No post types with the block editor found.', 'npx-block-manager' ) ) + '</div>';
		}
	}

	/* ---- Register with the app entry point ---- */
	npxBm.tabs[ 'post-types' ] = renderPostTypesTab;
} )();
