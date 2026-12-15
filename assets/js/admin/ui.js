/**
 * NPX Block Manager admin: shared UI parts (sidebar, block group card, search, category heading).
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
	var resetButtonHtml = npxBm.resetButtonHtml;
	var renderIcon = npxBm.renderIcon;

	/**
	 * Show an item card as enabled or disabled, for sighted and assistive-tech users.
	 *
	 * @param {HTMLElement} item - The `.item` button.
	 * @param {boolean}     off  - Whether the item is now disabled.
	 */
	function setItemOff( item, off ) {
		item.classList.toggle( 'disabled', off );
		item.setAttribute( 'aria-checked', off ? 'false' : 'true' );
		var sw = item.querySelector( '.npx-bm-block-switch' );
		if ( sw ) { sw.classList.toggle( 'disabled', off ); }
	}

	/**
	 * Set a category switch (heading or sidebar) to on or off.
	 *
	 * @param {HTMLElement} sw     - The switch button.
	 * @param {boolean}     allOff - True when every item in the category is disabled.
	 */
	function setBulkSwitch( sw, allOff ) {
		sw.classList.toggle( 'disabled', allOff );
		sw.dataset.state = allOff ? 'inactive' : 'active';
		sw.setAttribute( 'aria-checked', allOff ? 'false' : 'true' );
	}

	/**
	 * Update the [active/total] counter displayed in a category heading.
	 *
	 * Also syncs the heading's toggle switch and the corresponding TOC sidebar
	 * switch to reflect whether all blocks in the category are disabled.
	 *
	 * @param {HTMLElement} groupEl - The `.npx-bm-block-group` container element.
	 */
	function updateCategoryHeading( groupEl ) {
		var items    = groupEl.querySelectorAll( '.npx-bm-block-list .item' );
		var total    = items.length;
		var offCount = groupEl.querySelectorAll( '.npx-bm-block-list .item.disabled' ).length;
		var allOff   = offCount === total;
		var span     = groupEl.querySelector( '.npx-bm-block-list-heading h3 span' );
		var sw       = groupEl.querySelector( '.npx-bm-block-list-heading .npx-bm-block-switch' );
		if ( span ) { span.textContent = '[' + ( total - offCount ) + '/' + total + ']'; }
		if ( sw ) { setBulkSwitch( sw, allOff ); }
		var catSlug = groupEl.id.replace( /^block-/, '' );
		var tocSw   = document.querySelector( '.npx-bm-toc-switch[data-cat="' + catSlug + '"]' );
		if ( tocSw ) { setBulkSwitch( tocSw, allOff ); }
	}

	/* ------------------------------------------------------------------ */
	/*  Sidebar builder                                                     */
	/* ------------------------------------------------------------------ */

	/**
	 * Build the `.npx-bm-sidebar` element with legend, search, and TOC.
	 *
	 * This is a reusable sidebar factory used by the Blocks, Categories, and
	 * Patterns tabs. It creates three sections:
	 *
	 *   1. **Legend** — Active/Disabled/Filtered counters with slide animations.
	 *   2. **Search** — Filter input that calls `opts.onSearch` on input.
	 *   3. **TOC**    — Scrollable table-of-contents with optional per-category
	 *                   toggle switches (when `opts.onBulkCat` is provided).
	 *
	 * @param {Object}   opts
	 * @param {number}   opts.activeCount   - Initial active item count.
	 * @param {number}   opts.disabledCount - Initial disabled item count.
	 * @param {number}   opts.filteredCount - Initial filtered item count.
	 * @param {string[]} opts.catOrder      - Ordered category slugs for the TOC.
	 * @param {Object}   opts.catTitles     - Map of slug → display title.
	 * @param {Function} opts.onSearch      - Callback receiving the search term string.
	 * @param {string}   opts.id            - Suffix for element IDs (e.g. 'blocks').
	 * @param {Function} [opts.onBulkCat]   - Callback(slug, switchEl) for bulk toggle.
	 * @param {Function} [opts.getCatState] - Returns boolean: true if all blocks in slug are off.
	 * @return {{ sidebar: HTMLElement, updateCounts: Function, refreshToc: Function }} Sidebar element and its update helpers.
	 */
	function buildSidebar( opts ) {
		var activeEl, disabledEl, filteredEl;

		/* Legend (counts) */
		function makeLegend( cls, label, count ) {
			var strong = el( 'strong', { 'data-prev': count } );
			strong.textContent = count;
			var spanWrap = el( 'span', null, strong );
			var div      = el( 'div', null, spanWrap );
			var legend   = el( 'div', { className: 'npx-bm-legend ' + cls, title: count + ' ' + label } );
			legend.appendChild( div );
			legend.appendChild( el( 'span', null, label ) );
			return { legend, strong };
		}

		var activeL   = makeLegend( 'npx-bm-legend--total',    __( 'Active', 'npx-block-manager' ),   opts.activeCount );
		var disabledL = makeLegend( 'npx-bm-legend--disabled', __( 'Disabled', 'npx-block-manager' ), opts.disabledCount );
		var filteredL = makeLegend( 'npx-bm-legend--filtered', __( 'Filtered', 'npx-block-manager' ), opts.filteredCount );
		activeEl   = activeL.strong;
		disabledEl = disabledL.strong;
		filteredEl = filteredL.strong;

		var legendWrap = el( 'div', { className: 'npx-bm-cta-wrap' }, [
			activeL.legend, disabledL.legend, filteredL.legend,
		] );
		var legendCta = el( 'div', {
			className: 'npx-bm-cta npx-bm-cta-block-legend',
			'aria-label': __( 'Current status', 'npx-block-manager' ),
		}, legendWrap );

		/* Search */
		var searchInput = el( 'input', {
			type: 'text', id: 'npx-bm-search',
			placeholder: __( 'Search\u2026', 'npx-block-manager' ),
			'aria-label': __( 'Search', 'npx-block-manager' ),
		} );
		searchInput.addEventListener( 'input', function () {
			opts.onSearch( searchInput.value );
		} );
		var searchWrap = el( 'div', { className: 'npx-bm-search' }, searchInput );

		/* TOC */
		var tocWrap = el( 'div', { className: 'npx-bm-cta-wrap', id: 'npx-bm-toc-' + opts.id } );
		function buildToc() {
			tocWrap.innerHTML = '';
			opts.catOrder.forEach( function ( slug ) {
				var btn = el( 'button', { type: 'button', className: 'npx-bm-toc' } );
				btn.textContent = opts.catTitles[ slug ] || slug;
				btn.addEventListener( 'click', function () {
					var target = document.getElementById( 'block-' + slug );
					if ( target ) {
						target.scrollIntoView( { behavior: 'smooth', block: 'start' } );
					}
				} );
				if ( opts.onBulkCat ) {
					var allOff = opts.getCatState ? opts.getCatState( slug ) : false;
					var sw = el( 'button', {
						type: 'button',
						className: 'npx-bm-toc-switch npx-bm-block-switch' + ( allOff ? ' disabled' : '' ),
						'data-state': allOff ? 'inactive' : 'active',
						'data-cat': slug,
						role: 'switch',
						'aria-checked': allOff ? 'false' : 'true',
						'aria-label': sprintf(
							/* translators: %s: category title. */
							__( 'Toggle all in %s', 'npx-block-manager' ),
							opts.catTitles[ slug ] || slug
						),
						title: __( 'Toggle all blocks in this category', 'npx-block-manager' ),
					}, '<span class="npx-bm-block-switch--inner"><span></span></span>' );
					( function ( s ) {
						s.addEventListener( 'click', function () { opts.onBulkCat( slug, s ); } );
					} )( sw );
					var row = el( 'div', { className: 'npx-bm-toc-row' }, [ btn, sw ] );
					tocWrap.appendChild( row );
				} else {
					tocWrap.appendChild( btn );
				}
			} );
		}
		buildToc();

		var searchCta = el( 'div', { className: 'npx-bm-cta' }, searchWrap );
		var tocCta    = el( 'div', { className: 'npx-bm-cta' }, tocWrap );
		var sidebarChildren = [ legendCta, searchCta, tocCta ];

		if ( opts.help && opts.help.paragraphs && opts.help.paragraphs.length ) {
			var helpInner = el( 'div', { className: 'npx-bm-cta-wrap npx-bm-cta-wrap--help' } );
			opts.help.paragraphs.forEach( function ( paragraph ) {
				helpInner.appendChild( el( 'p', null, paragraph ) );
			} );
			sidebarChildren.splice( 2, 0, el( 'div', { className: 'npx-bm-cta npx-bm-cta--help' }, [
				el( 'h3', null, __( 'What\'s This?', 'npx-block-manager' ) ),
				helpInner,
			] ) );
		}

		var sidebar = el( 'div', { className: 'npx-bm-sidebar' }, sidebarChildren );

		function animateCount( strongEl, newVal ) {
			var prev = parseInt( strongEl.dataset.prev ) || 0;
			var dir  = prev > newVal ? 'up' : 'down';
			strongEl.classList.add( 'slide-' + dir );
			setTimeout( function () {
				strongEl.textContent     = newVal;
				strongEl.dataset.prev    = newVal;
				strongEl.classList.add( 'slide-' + dir + '-done' );
				strongEl.classList.remove( 'slide-' + dir );
				setTimeout( function () {
					strongEl.classList.remove( 'slide-' + dir + '-done' );
				}, 75 );
			}, 200 );
		}

		return {
			sidebar,
			updateCounts ( active, disabled, filtered ) {
				animateCount( activeEl,   active );
				animateCount( disabledEl, disabled );
				animateCount( filteredEl, filtered );
			},
			refreshToc () { buildToc(); },
		};
	}

	/* ------------------------------------------------------------------ */
	/*  Block group renderer (shared by Blocks and Post Types)             */
	/* ------------------------------------------------------------------ */

	/**
	 * Render one `.npx-bm-block-group` element (a category section with heading and block list).
	 *
	 * Creates the category heading (with [active/total] counter and optional bulk
	 * toggle switch), and renders each block as a clickable button with icon,
	 * title, name, and individual toggle switch.
	 *
	 * Used by the Blocks, Patterns, and Post Types tabs.
	 *
	 * @param {string}        catSlug       - Category slug (used as group element ID).
	 * @param {string}        catTitle      - Category display title.
	 * @param {Object[]}      blocks        - Block objects in this category.
	 * @param {string[]|Set}  disabledNames - Disabled block names (Array or Set).
	 * @param {string[]}      filteredNames - Block names that are filter-locked (non-toggleable).
	 * @param {Function}      onToggle      - Callback(blockName, btnEl, groupEl) for single toggle.
	 * @param {Function|null} onBulk        - Callback(groupEl, direction, switchEl) for bulk toggle.
	 * @return {HTMLElement} The `.npx-bm-block-group` container element.
	 */
	function renderBlockGroup( catSlug, catTitle, blocks, disabledNames, filteredNames, onToggle, onBulk ) {
		var isDisabled = typeof disabledNames.has === 'function'
			? function ( name ) { return disabledNames.has( name ); }
			: function ( name ) { return disabledNames.indexOf( name ) !== -1; };
		var isFiltered = function ( name ) { return filteredNames && filteredNames.indexOf( name ) !== -1; };

		var offCount = blocks.filter( function ( b ) { return isDisabled( b.name ); } ).length;
		var total    = blocks.length;
		var allOff   = offCount === total;

		var countSpan = el( 'span' );
		countSpan.textContent = '[' + ( total - offCount ) + '/' + total + ']';

		var h3 = el( 'h3' );
		h3.textContent = catTitle;
		h3.appendChild( countSpan );

		var heading = el( 'div', { className: 'npx-bm-block-list-heading' }, h3 );

		if ( onBulk ) {
			var sw = el( 'button', {
				type: 'button',
				className: 'npx-bm-block-switch' + ( allOff ? ' disabled' : '' ),
				'data-state': allOff ? 'inactive' : 'active',
				role: 'switch',
				'aria-checked': allOff ? 'false' : 'true',
				'aria-label': sprintf(
					/* translators: %s: category title. */
					__( 'Toggle all in %s', 'npx-block-manager' ),
					catTitle
				),
				title: __( 'Toggle all in this category', 'npx-block-manager' ),
			}, '<span class="npx-bm-block-switch--inner"><span></span></span>' );
			sw.addEventListener( 'click', function () {
				var direction = sw.dataset.state === 'active' ? 'disable' : 'enable';
				onBulk( group, direction, sw );
			} );
			heading.appendChild( sw );
		}

		var list = el( 'div', { className: 'npx-bm-block-list' } );

		blocks.forEach( function ( block ) {
			var off      = isDisabled( block.name );
			var filtered = isFiltered( block.name );
			var isVar    = !! block.variation;

			var btn = el( 'button', {
				type: 'button',
				className: 'item block-button' +
					( off ? ' disabled' : '' ) +
					( filtered ? ' filtered' : '' ) +
					( isVar ? ' is-variation' : '' ),
				'data-id':       block.name,
				'data-title':    block.title || block.name,
				'data-category': catSlug,
				role:            'switch',
				'aria-checked':  off ? 'false' : 'true',
				'aria-disabled': filtered ? 'true' : null,
			} );

			var prefixHtml = isVar
				? '<span class="block-title--prefix">' + escHtml( sprintf( /* translators: %s: parent block title, e.g. "Embed". */ __( '%s Variation:', 'npx-block-manager' ), block.prefix ) ) + ' </span>'
				: '';

			// For variations show "core/embed » twitter" instead of the raw compound key.
			var nameLabel = isVar
				? escHtml( block.variation ) + ' \u00bb ' + escHtml( block.name.split( ';' ).pop() )
				: escHtml( block.name );

			btn.innerHTML =
				'<span class="npx-bm-item-inner">' +
					'<span class="icon" aria-hidden="true">' + renderIcon( block ) + '</span>' +
					'<span class="npx-bm-item-title">' + prefixHtml + escHtml( block.title || block.name ) +
						'<span>' + nameLabel + '</span>' +
					'</span>' +
					'<span class="npx-bm-block-switch' + ( off ? ' disabled' : '' ) + '" aria-hidden="true">' +
						'<span class="npx-bm-block-switch--inner"><span></span></span>' +
					'</span>' +
				'</span>';

			btn.addEventListener( 'click', function () {
				if ( btn.classList.contains( 'loading' ) ) { return; }
				if ( filtered ) {
					window.alert( __( 'This item has been disabled via a hook and cannot be modified.', 'npx-block-manager' ) );
					return;
				}
				onToggle( block.name, btn, group );
			} );

			list.appendChild( btn );
		} );

		var group = el( 'div', {
			className: 'npx-bm-block-group',
			id: 'block-' + catSlug,
		}, [ heading, list ] );

		return group;
	}

	/* ------------------------------------------------------------------ */
	/*  Shared search handler                                               */
	/* ------------------------------------------------------------------ */

	/**
	 * Filter visible blocks in the grid by a search term.
	 *
	 * Hides items whose `data-title` doesn't contain the search term, and
	 * hides entire category groups if none of their items match. Passing an
	 * empty string resets all items to visible.
	 *
	 * @param {string}      term     - Search term (case-insensitive substring match).
	 * @param {HTMLElement} blocksEl - The `.npx-bm-blocks` container to search within.
	 */
	function handleSearch( term, blocksEl ) {
		var groups = blocksEl.querySelectorAll( '.npx-bm-block-group' );
		if ( ! groups.length ) { return; }

		if ( term !== '' ) {
			Array.from( groups ).forEach( function ( group ) {
				var items = group.querySelectorAll( '.item' );
				var visible = 0;
				items.forEach( function ( item ) {
					var found = item.dataset.title.toLowerCase().indexOf( term.toLowerCase() ) !== -1;
					item.style.display = found ? '' : 'none';
					if ( found ) { visible++; }
				} );
				group.style.display = visible === 0 ? 'none' : '';
			} );
		} else {
			groups.forEach( function ( group ) {
				group.style.display = '';
				group.querySelectorAll( '.item' ).forEach( function ( item ) {
					item.style.display = '';
				} );
			} );
		}
	}

	/* ------------------------------------------------------------------ */
	/*  Header and Reset button (used by every tab)                         */
	/* ------------------------------------------------------------------ */

	/**
	 * Create a Reset-style button for a tab header.
	 *
	 * @param {string}  title    - Tooltip text.
	 * @param {string}  label    - Visible, translated label.
	 * @param {boolean} disabled - Whether the button starts disabled.
	 * @return {HTMLButtonElement} The button (the caller attaches the click handler).
	 */
	function createResetButton( title, label, disabled ) {
		var btn = el( 'button', {
			type: 'button',
			className: 'npx-bm-btn npx-bm-btn--reset button',
			title,
			disabled: disabled ? 'disabled' : null,
		} );
		btn.innerHTML = resetButtonHtml( label );
		return btn;
	}

	/**
	 * Show a Reset-style button as busy while a request runs.
	 *
	 * @param {HTMLElement} btn     - The button.
	 * @param {Promise}     request - The pending request.
	 * @return {Promise} The same request, settled after the busy state is cleared.
	 */
	function withSpin( btn, request ) {
		btn.classList.add( 'spin' );
		btn.setAttribute( 'aria-busy', 'true' );
		return request.finally( function () {
			btn.classList.remove( 'spin' );
			btn.removeAttribute( 'aria-busy' );
		} );
	}

	/**
	 * Build the white sticky band at the top of a tab: title, description and buttons.
	 *
	 * @param {Object}        opts
	 * @param {string}        opts.title          - Translated tab title.
	 * @param {string}        opts.description    - Translated one-line description.
	 * @param {HTMLElement[]} opts.buttons        - Buttons shown on the right.
	 * @param {HTMLElement[]} [opts.afterButtons] - Extra children of the options area (e.g. a dropdown panel).
	 * @param {HTMLElement[]} [opts.afterContent] - Extra children of the band (e.g. the hanging post type tabs).
	 * @return {HTMLElement} The `<header>` element.
	 */
	function buildHeader( opts ) {
		var options = [ el( 'div', null, opts.buttons ) ].concat( opts.afterButtons || [] );
		var content = [
			el( 'div', { className: 'npx-bm-block-header--title' }, [
				el( 'h2', null, '<span>' + escHtml( opts.title ) + '</span>' ),
				el( 'p', null, opts.description ),
			] ),
			el( 'div', { className: 'npx-bm-options' }, options ),
		].concat( opts.afterContent || [] );

		return el( 'header', { className: 'npx-bm-block-header' },
			el( 'div', { className: 'npx-bm-container' }, content )
		);
	}

	/* ---- Shared with the other admin files ---- */
	npxBm.updateCategoryHeading = updateCategoryHeading;
	npxBm.setItemOff = setItemOff;
	npxBm.setBulkSwitch = setBulkSwitch;
	npxBm.createResetButton = createResetButton;
	npxBm.withSpin = withSpin;
	npxBm.buildHeader = buildHeader;
	npxBm.buildSidebar = buildSidebar;
	npxBm.renderBlockGroup = renderBlockGroup;
	npxBm.handleSearch = handleSearch;
} )();
