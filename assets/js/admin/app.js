/**
 * NPX Block Manager admin: entry point. Picks the tab from `npx_bm_localize.activeTab` and renders it.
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
	var createNotificationList = npxBm.createNotificationList;
	var showPageLoader = npxBm.showPageLoader;
	var loc = npxBm.loc;

	/**
	 * Entry point: render the tab chosen by the server (`activeTab`).
	 *
	 * Creates the notification container, shows a loader, then calls the
	 * renderer the tab file registered in `npxBm.tabs`.
	 */
	function init() {
		createNotificationList();

		var appEl = document.getElementById( 'app' );
		if ( ! appEl ) { return; }

		appEl.className = 'npx-bm';

		var view = npxBm.tabs[ loc.activeTab ] ? loc.activeTab : 'blocks';

		var loadingText = {
			blocks: __( 'Loading blocks\u2026', 'npx-block-manager' ),
			categories: __( 'Loading categories\u2026', 'npx-block-manager' ),
			patterns: __( 'Loading patterns\u2026', 'npx-block-manager' ),
			'post-types': __( 'Loading post types\u2026', 'npx-block-manager' ),
		};
		showPageLoader( appEl, loadingText[ view ] );
		setTimeout( function () {
			appEl.innerHTML = '';
			npxBm.tabs[ view ]( appEl );
		}, 250 );
	}

	// Run after DOM is ready.
	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
