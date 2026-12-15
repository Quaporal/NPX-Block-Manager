/**
 * NPX Block Manager admin: shared renderer for the Blocks and Patterns tabs.
 *
 * Both tabs show a list of names grouped by category, with a toggle per item,
 * a bulk toggle per category and a Reset button. They only differ in their
 * data and endpoints, which the caller passes in as a config object.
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
	var buildHeader = npxBm.buildHeader;
	var notify = npxBm.notify;
	var networkError = npxBm.networkError;
	var updateCategoryHeading = npxBm.updateCategoryHeading;
	var buildSidebar = npxBm.buildSidebar;
	var renderBlockGroup = npxBm.renderBlockGroup;
	var handleSearch = npxBm.handleSearch;
	var setItemOff = npxBm.setItemOff;
	var setBulkSwitch = npxBm.setBulkSwitch;
	var withSpin = npxBm.withSpin;

	/**
	 * @typedef {Object} NameListMessages
	 * @property {string} resetTitle   - Reset button tooltip.
	 * @property {string} resetConfirm - Confirm dialog text.
	 * @property {string} resetError   - Shown when the reset fails.
	 * @property {string} resetDone    - Fallback success message for the reset.
	 * @property {string} toggleError  - Shown when a single toggle fails.
	 * @property {string} toggleDone   - Fallback success message for a toggle.
	 * @property {string} bulkError    - Shown when a category toggle fails.
	 * @property {string} bulkDone     - Fallback success message for a category toggle.
	 */

	/**
	 * @typedef {Object} NameListConfig
	 * @property {string}           id           - Sidebar id (`blocks`, `patterns`).
	 * @property {string}           title        - Tab title.
	 * @property {string}           description  - Tab description.
	 * @property {string[]}         help         - Sidebar help paragraphs.
	 * @property {string[]}         disabled     - Disabled names (copied, then kept in sync with the server).
	 * @property {string[]}         filtered     - Names locked by a PHP filter.
	 * @property {Object[]}         countItems   - Items the legend counts.
	 * @property {Object}           titles       - Item name => display title, for notifications.
	 * @property {string[]}         catOrder     - Category slugs in display order.
	 * @property {Object}           catTitles    - Category slug => title.
	 * @property {Object}           groups       - Category slug => items (`{ name, title, category, icon }`).
	 * @property {Object}           [extraGroup] - A group shown first, without a bulk switch: `{ slug, title, items }`.
	 * @property {boolean}          tocSwitches  - Show a bulk switch next to each sidebar category.
	 * @property {string}           resetPath    - REST path for the Reset button.
	 * @property {Object}           toggle       - `{ path, param, responseKey }` for a single toggle.
	 * @property {string}           bulkType     - `type` argument for `npx_bm/bulk_process`.
	 * @property {NameListMessages} messages     - Translated strings.
	 */

	/**
	 * Render a Blocks/Patterns style tab into the container.
	 *
	 * @param {HTMLElement}    container - The `#app` element.
	 * @param {NameListConfig} cfg       - Tab configuration.
	 */
	function renderNameListTab( container, cfg ) {
		var disabled = cfg.disabled.slice();
		var msg      = cfg.messages;

		function countTotals() {
			var dis = cfg.countItems.filter( function ( b ) { return disabled.indexOf( b.name ) !== -1; } ).length;
			var fil = cfg.countItems.filter( function ( b ) { return cfg.filtered.indexOf( b.name ) !== -1; } ).length;
			return { active: cfg.countItems.length - dis - fil, disabled: dis, filtered: fil };
		}

		function refreshCounts() {
			var t = countTotals();
			sidebarCtrl.updateCounts( t.active, t.disabled, t.filtered );
		}

		function replaceDisabled( names ) {
			disabled.length = 0;
			( names || [] ).forEach( function ( n ) { disabled.push( n ); } );
		}

		// ---- Header ----
		var resetBtn = createResetButton( msg.resetTitle, __( 'Reset', 'npx-block-manager' ), ! disabled.length );
		resetBtn.addEventListener( 'click', function () {
			if ( ! disabled.length ) { return; }
			if ( ! window.confirm( msg.resetConfirm ) ) { return; }
			withSpin( resetBtn, apiFetch( cfg.resetPath ) ).then( function ( data ) {
				if ( ! data || ! data.success ) {
					notify( ( data && data.msg ) || msg.resetError, false );
					return;
				}
				disabled.length = 0;
				blocksEl.querySelectorAll( '.item.disabled:not(.filtered)' ).forEach( function ( i ) { setItemOff( i, false ); } );
				blocksEl.querySelectorAll( '.npx-bm-block-group' ).forEach( function ( g ) { updateCategoryHeading( g ); } );
				refreshCounts();
				resetBtn.setAttribute( 'disabled', 'disabled' );
				notify( data.msg || msg.resetDone, true );
			} ).catch( function () {
				notify( msg.resetError, false );
			} );
		} );

		var header = buildHeader( {
			title: cfg.title,
			description: cfg.description,
			buttons: [ resetBtn ],
		} );

		// ---- Sidebar ----
		var totals = countTotals();
		var sidebarOpts = {
			activeCount:   totals.active,
			disabledCount: totals.disabled,
			filteredCount: totals.filtered,
			catOrder:      cfg.catOrder,
			catTitles:     cfg.catTitles,
			onSearch ( t ) { handleSearch( t, blocksEl ); },
			id:            cfg.id,
			help:          { paragraphs: cfg.help },
		};
		if ( cfg.tocSwitches ) {
			sidebarOpts.onBulkCat = function ( slug, sw ) {
				var groupEl = document.getElementById( 'block-' + slug );
				if ( ! groupEl ) { return; }
				onBulk( groupEl, sw.dataset.state === 'active' ? 'disable' : 'enable', sw );
			};
			sidebarOpts.getCatState = function ( slug ) {
				var items = cfg.groups[ slug ] || [];
				return items.length > 0 && items.every( function ( b ) {
					return disabled.indexOf( b.name ) !== -1;
				} );
			};
		}
		var sidebarCtrl = buildSidebar( sidebarOpts );

		// ---- Groups ----
		var blocksEl = el( 'div', { className: 'npx-bm-blocks' } );

		function onToggle( name, btn, groupEl ) {
			btn.classList.add( 'loading' );
			var args = { title: cfg.titles[ name ] || name, type: disabled.indexOf( name ) !== -1 ? 'enable' : 'disable' };
			args[ cfg.toggle.param ] = name;

			apiFetch( cfg.toggle.path, args )
				.then( function ( data ) {
					btn.classList.remove( 'loading' );
					if ( data && data.success && data[ cfg.toggle.responseKey ] !== undefined ) {
						replaceDisabled( data[ cfg.toggle.responseKey ] );
						setItemOff( btn, disabled.indexOf( name ) !== -1 );
						updateCategoryHeading( groupEl );
						refreshCounts();
						if ( disabled.length ) { resetBtn.removeAttribute( 'disabled' ); }
						notify( data.msg || msg.toggleDone, true );
					} else {
						notify( ( data && data.msg ) || msg.toggleError, false );
					}
				} )
				.catch( function () {
					btn.classList.remove( 'loading' );
					networkError();
				} );
		}

		function onBulk( groupEl, direction, sw ) {
			var listEl = groupEl.querySelector( '.npx-bm-block-list' );
			var items  = listEl.querySelectorAll( '.item:not(.filtered)' );
			if ( ! items.length ) { return; }
			var names     = Array.from( items ).map( function ( i ) { return i.dataset.id; } );
			var prevOff   = sw && sw.dataset.state === 'inactive';
			listEl.classList.add( 'loading' );
			if ( sw ) { setBulkSwitch( sw, direction === 'disable' ); }

			apiFetch( 'npx_bm/bulk_process/', { blocks: names, type: cfg.bulkType, direction } )
				.then( function ( data ) {
					listEl.classList.remove( 'loading' );
					if ( data && data.success ) {
						replaceDisabled( data.disabled );
						items.forEach( function ( i ) { setItemOff( i, disabled.indexOf( i.dataset.id ) !== -1 ); } );
						updateCategoryHeading( groupEl );
						refreshCounts();
						if ( disabled.length ) { resetBtn.removeAttribute( 'disabled' ); }
						notify( data.msg || msg.bulkDone, true );
					} else {
						if ( sw ) { setBulkSwitch( sw, prevOff ); }
						notify( ( data && data.msg ) || msg.bulkError, false );
					}
				} )
				.catch( function () {
					listEl.classList.remove( 'loading' );
					if ( sw ) { setBulkSwitch( sw, prevOff ); }
					networkError();
				} );
		}

		if ( cfg.extraGroup && cfg.extraGroup.items.length ) {
			blocksEl.appendChild(
				renderBlockGroup( cfg.extraGroup.slug, cfg.extraGroup.title, cfg.extraGroup.items, disabled, cfg.filtered, onToggle, null )
			);
		}

		cfg.catOrder.forEach( function ( slug ) {
			var items = cfg.groups[ slug ];
			if ( ! items || ! items.length ) { return; }
			blocksEl.appendChild(
				renderBlockGroup( slug, cfg.catTitles[ slug ] || slug, items, disabled, cfg.filtered, onToggle, onBulk )
			);
		} );

		var wrapper = el( 'div', { className: 'npx-bm-block-list-wrapper' },
			el( 'div', { className: 'npx-bm-container' }, [ sidebarCtrl.sidebar, blocksEl ] )
		);

		container.appendChild( header );
		container.appendChild( wrapper );
	}

	npxBm.renderNameListTab = renderNameListTab;
} )();
