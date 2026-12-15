/**
 * NPX Block Manager admin: shared constants, DOM/REST/notification helpers and the `npxBm` namespace.
 *
 * Build-free: loaded with wp_enqueue_script, shares state through `window.npxBm`.
 * See docs/ARCHITECTURE.md.
 *
 * @package
 */
( function () {
	'use strict';

	var npxBm = ( window.npxBm = window.npxBm || {} );
	npxBm.tabs = npxBm.tabs || {};

	/* ------------------------------------------------------------------ */
	/*  Data shapes (see docs/DATA-MODEL.md)                                */
	/* ------------------------------------------------------------------ */

	/**
	 * A block-to-category override.
	 *
	 * @typedef {Object} CategoryOverride
	 * @property {string} block Block name, e.g. "core/image".
	 * @property {string} cat   Category slug the block is moved to.
	 */

	/**
	 * A post type that can be managed on the Post Types tab.
	 *
	 * @typedef {Object} PostTypeEntry
	 * @property {string}  name    Post type slug.
	 * @property {string}  label   Display label.
	 * @property {boolean} visible Whether the post type has a tab.
	 */

	/**
	 * A switch that controls a whole pattern source (core, remote, uncategorized).
	 *
	 * @typedef {Object} VirtualPattern
	 * @property {string} name        Reserved name, e.g. "npx_bm/core-patterns".
	 * @property {string} title       Translated title.
	 * @property {string} description Translated description.
	 */

	/**
	 * Registered patterns of one pattern category.
	 *
	 * @typedef {Object} PatternGroup
	 * @property {string}   label       Display label.
	 * @property {string}   name        Category name.
	 * @property {string}   description Category description.
	 * @property {Object[]} patterns    Registry pattern objects ({ name, title, categories, … }).
	 */

	/**
	 * Data injected by NPX_BM_Admin::enqueue(). "Filtered" lists come from PHP
	 * filters and are locked in the UI; "All" lists are option + filter.
	 *
	 * @typedef {Object} NpxBmLocalize
	 * @property {string}                       root                  REST root URL.
	 * @property {string}                       nonce                 REST nonce, sent as X-WP-Nonce.
	 * @property {string}                       wpVersion             WordPress version.
	 * @property {string}                       activeTab             'blocks', 'categories', 'patterns' or 'post-types'.
	 * @property {string[]}                     disabledBlocks        Disabled blocks stored in the option (filtered names removed).
	 * @property {string[]}                     filteredBlocks        Blocks disabled by the npx_bm_disabled_blocks filter.
	 * @property {string[]}                     disabledBlocksAll     Option plus filter.
	 * @property {CategoryOverride[]}           blockCategories       Category overrides stored in the option.
	 * @property {CategoryOverride[]}           filteredCategories    Overrides from the npx_bm_block_categories filter.
	 * @property {CategoryOverride[]}           filteredCategoriesAll Option plus filter.
	 * @property {Object<string, PatternGroup>} patterns              Patterns grouped by category slug.
	 * @property {VirtualPattern[]}             virtualPatterns       Pattern-source switches.
	 * @property {string[]}                     disabledPatterns      Disabled patterns stored in the option.
	 * @property {string[]}                     filteredPatterns      Patterns disabled by the npx_bm_disabled_patterns filter.
	 * @property {string[]}                     disabledPatternsAll   Option plus filter.
	 * @property {PostTypeEntry[]}              postTypes             Manageable post types.
	 * @property {Object<string, string[]>}     postTypeBlocks        Post type slug to disabled block names.
	 */

	/* ------------------------------------------------------------------ */
	/*  Constants                                                           */
	/* ------------------------------------------------------------------ */

	/**
	 * Blocks to always exclude from the admin UI lists.
	 * These are internal/deprecated blocks that should never appear.
	 * @type {string[]}
	 */
	var EXCLUDED_BLOCKS = [
		'core/missing',
		'core/text-columns',
		'core/navigation-submenu',
	];

	/**
	 * Block types whose variations should be expanded as individual toggleable
	 * items in the block list (e.g. core/embed → YouTube, Twitter, etc.).
	 * @type {string[]}
	 */
	var VARIATION_BLOCKS = [ 'core/embed', 'core/paragraph', 'core/heading' ];

	/* ------------------------------------------------------------------ */
	/*  Utilities                                                           */
	/* ------------------------------------------------------------------ */

	/** @type {NpxBmLocalize} Localized data from wp_localize_script ('npx_bm_localize'). */
	var loc = window.npx_bm_localize || {};

	var __ = wp.i18n.__;

	/**
	 * Escape HTML special characters to prevent XSS in innerHTML assignments.
	 *
	 * @param {string} str - Raw string to escape.
	 * @return {string} HTML-safe string.
	 */
	function escHtml( str ) {
		return String( str )
			.replace( /&/g, '&amp;' ).replace( /</g, '&lt;' )
			.replace( />/g, '&gt;' ).replace( /"/g, '&quot;' );
	}

	/**
	 * Create a DOM element with attributes and children.
	 *
	 * A lightweight alternative to React.createElement for vanilla JS DOM building.
	 * Supports 'className', 'htmlFor', and 'on*' event listener attributes.
	 * Children can be a string (set as innerHTML), a single node, or an array of nodes.
	 *
	 * @param {string}                           tag      - HTML tag name.
	 * @param {Object|null}                      attrs    - Attribute map (className, onClick, etc.).
	 * @param {string|HTMLElement|HTMLElement[]} children - Content to append.
	 * @return {HTMLElement} The created DOM element.
	 */
	function el( tag, attrs, children ) {
		var node = document.createElement( tag );
		if ( attrs ) {
			Object.keys( attrs ).forEach( function ( k ) {
				if ( k === 'className' ) {
					node.className = attrs[ k ];
				} else if ( k === 'htmlFor' ) {
					node.htmlFor = attrs[ k ];
				} else if ( k.startsWith( 'on' ) ) {
					node.addEventListener( k.slice( 2 ).toLowerCase(), attrs[ k ] );
				} else if ( attrs[ k ] === null || attrs[ k ] === undefined || attrs[ k ] === false ) {
					
				} else {
					node.setAttribute( k, attrs[ k ] );
				}
			} );
		}
		if ( children ) {
			if ( typeof children === 'string' ) {
				node.innerHTML = children;
			} else if ( Array.isArray( children ) ) {
				children.forEach( function ( c ) { if ( c ) {node.appendChild( c );} } );
			} else {
				node.appendChild( children );
			}
		}
		return node;
	}

	/**
	 * POST to the plugin's REST API and return parsed JSON.
	 *
	 * Uses the root URL and nonce from `npx_bm_localize`. All four tab
	 * renderers use this helper for REST API calls.
	 *
	 * @param {string} path - Relative REST path, e.g. 'npx_bm/toggle/'.
	 * @param {Object} data - JSON-serializable request body.
	 * @return {Promise<Object>} Parsed JSON response.
	 */
	function apiFetch( path, data ) {
		return fetch( loc.root + path, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': loc.nonce },
			body: JSON.stringify( data ),
		} ).then( function ( r ) {
			return r.json().catch( function () { return {}; } ).then( function ( body ) {
				if ( ! r.ok ) {
					return { success: false, msg: ( body && body.message ) || 'Request failed (' + r.status + ').' };
				}
				return body;
			} );
		} );
	}

	/**
	 * Build the inner HTML of a Reset-style header button (icon + label).
	 *
	 * @param {string} label - Already-translated button label.
	 * @return {string} HTML string.
	 */
	function resetButtonHtml( label ) {
		return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
			'<path d="M21 8C21 10.7614 18.7614 13 16 13C13.2386 13 11 10.7614 11 8C11 5.23858 13.2386 3 16 3C18.7614 3 21 5.23858 21 8Z" stroke="#999999" stroke-width="2"/>' +
			'<path d="M10 15.5C10 17.433 8.433 19 6.5 19C4.567 19 3 17.433 3 15.5C3 13.567 4.567 12 6.5 12C8.433 12 10 13.567 10 15.5Z" stroke="#999999" stroke-width="2"/>' +
			'<path d="M19 18.5C19 19.8807 17.8807 21 16.5 21C15.1193 21 14 19.8807 14 18.5C14 17.1193 15.1193 16 16.5 16C17.8807 16 19 17.1193 19 18.5Z" stroke="#999999" stroke-width="2"/>' +
			'<path opacity="0.33" fill-rule="evenodd" clip-rule="evenodd" d="M11 8C11 5.23858 13.2386 3 16 3C18.7614 3 21 5.23858 21 8C21 10.7614 18.7614 13 16 13C13.2386 13 11 10.7614 11 8Z" fill="#999999"/>' +
			'<path opacity="0.33" fill-rule="evenodd" clip-rule="evenodd" d="M14 18.5C14 17.1193 15.1193 16 16.5 16C17.8807 16 19 17.1193 19 18.5C19 19.8807 17.8807 21 16.5 21C15.1193 21 14 19.8807 14 18.5Z" fill="#999999"/>' +
			'</svg><span>' + escHtml( label ) + '</span>';
	}

	/**
	 * Append a toast notification to the floating notification list.
	 *
	 * Creates a styled div that auto-dismisses after 3 seconds with a fade-out.
	 *
	 * @param {string}  msg     - Notification text to display.
	 * @param {boolean} success - True for success (green), false for error (red).
	 */
	function notify( msg, success ) {
		var list = document.getElementById( 'npx-bm-notification-list' );
		if ( ! list ) { return; }
		var item = el( 'div', {
			className: 'npx-bm-notification npx-bm-notification--' + ( success ? 'success' : 'error' ),
			role: 'alert',
		} );

		var icon = el( 'span', {
			className: 'dashicons dashicons-' + ( success ? 'yes-alt' : 'no' ),
			'aria-hidden': 'true',
		} );
		var text = el( 'span' );
		text.textContent = msg;
		item.appendChild( icon );
		item.appendChild( text );

		list.appendChild( item );

		window.requestAnimationFrame( function () {
			item.classList.add( 'active' );
		} );

		setTimeout( function () {
			item.classList.add( 'out' );
			setTimeout( function () {
				if ( item.parentNode ) { item.parentNode.removeChild( item ); }
			}, 1000 );
		}, 3000 );
	}

	/* ------------------------------------------------------------------ */
	/*  Notification list container                                         */
	/* ------------------------------------------------------------------ */

	/**
	 * Show the standard network-failure toast.
	 */
	function networkError() {
		notify( __( 'Network error.', 'npx-block-manager' ), false );
	}

	/**
	 * Create and append the floating notification list container to the body.
	 *
	 * @return {HTMLElement} The notification list element.
	 */
	function createNotificationList() {
		var list = el( 'div', { id: 'npx-bm-notification-list', className: 'npx-bm-notification-list' } );
		list.setAttribute( 'aria-live', 'assertive' );
		document.body.appendChild( list );
		return list;
	}

	/**
	 * Render an animated loader while a tab initializes.
	 *
	 * @param {HTMLElement} appEl   - The #app element.
	 * @param {string}      message - Loader message.
	 */
	function showPageLoader( appEl, message ) {
		var loader = el( 'div', { className: 'npx-bm-loader' },
			el( 'div', null, [
				el( 'div', { className: 'npx-bm-loader-pulse-wrap' },
					el( 'div', { className: 'npx-bm-loader-pulse' } )
				),
				el( 'div', null, message || __( 'Loading\u2026', 'npx-block-manager' ) ),
			] )
		);
		appEl.innerHTML = '';
		appEl.appendChild( loader );
	}

	/* ---- Shared with the other admin files ---- */
	npxBm.loc = loc;
	npxBm.EXCLUDED_BLOCKS = EXCLUDED_BLOCKS;
	npxBm.VARIATION_BLOCKS = VARIATION_BLOCKS;
	npxBm.escHtml = escHtml;
	npxBm.el = el;
	npxBm.apiFetch = apiFetch;
	npxBm.resetButtonHtml = resetButtonHtml;
	npxBm.notify = notify;
	npxBm.networkError = networkError;
	npxBm.createNotificationList = createNotificationList;
	npxBm.showPageLoader = showPageLoader;
} )();
