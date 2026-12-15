/**
 * NPX Block Manager admin: scrollable post type tab bar.
 *
 * A single row of tabs hanging from the sticky header band, like a chip bar:
 * when the tabs do not fit, ‹ › arrows appear (only on the side that has more),
 * long names are truncated, and the active tab scrolls into view. The CSS that
 * positions it is documented in docs/ARCHITECTURE.md ("Layout notes").
 *
 * Build-free: loaded with wp_enqueue_script, shares state through `window.npxBm`.
 *
 * @package
 */
( function () {
	'use strict';

	var npxBm = ( window.npxBm = window.npxBm || {} );
	var __ = wp.i18n.__;
	var el = npxBm.el;

	/**
	 * Build an inline chevron icon.
	 *
	 * @param {string} d - SVG path data.
	 * @return {string} SVG markup.
	 */
	function chevron( d ) {
		return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
	}

	/**
	 * Create the tab bar.
	 *
	 * @param {Function} onSelect - Called with a post type slug when its tab is clicked.
	 * @return {{ element: HTMLElement, setTabs: Function, setActive: Function }} The wrapper element to place in the header, plus `setTabs( postTypes )` and `setActive( slug )`.
	 */
	function createPostTypeTabBar( onSelect ) {
		var nav = el( 'nav', { id: 'npx-bm-pt-tabs', 'aria-label': __( 'Post types', 'npx-block-manager' ) } );
		var prevBtn = el( 'button', {
			type: 'button',
			className: 'npx-bm-pt-arrow npx-bm-pt-arrow--prev',
			'aria-label': __( 'Scroll post types left', 'npx-block-manager' ),
		}, chevron( 'M15 6l-6 6 6 6' ) );
		var nextBtn = el( 'button', {
			type: 'button',
			className: 'npx-bm-pt-arrow npx-bm-pt-arrow--next',
			'aria-label': __( 'Scroll post types right', 'npx-block-manager' ),
		}, chevron( 'M9 6l6 6-6 6' ) );
		var wrap = el( 'div', { id: 'npx-bm-pt-tabs-wrap' }, [ nav, prevBtn, nextBtn ] );

		/** Show an arrow only on the side that has more tabs out of view. */
		function updateArrows() {
			var max = nav.scrollWidth - nav.clientWidth;
			wrap.classList.toggle( 'has-prev', nav.scrollLeft > 1 );
			wrap.classList.toggle( 'has-next', nav.scrollLeft < max - 1 );
		}

		function scrollTabs( direction ) {
			nav.scrollBy( { left: direction * nav.clientWidth * 0.75, behavior: 'smooth' } );
		}

		/**
		 * Scroll a tab into view, leaving room for the arrow buttons.
		 *
		 * @param {HTMLElement} btn - The tab button.
		 */
		function revealTab( btn ) {
			var pad = 56;
			var left = btn.offsetLeft;
			var right = left + btn.offsetWidth;
			if ( left - pad < nav.scrollLeft ) {
				nav.scrollTo( { left: Math.max( 0, left - pad ), behavior: 'smooth' } );
			} else if ( right + pad > nav.scrollLeft + nav.clientWidth ) {
				nav.scrollTo( { left: right + pad - nav.clientWidth, behavior: 'smooth' } );
			}
		}

		prevBtn.addEventListener( 'click', function () { scrollTabs( -1 ); } );
		nextBtn.addEventListener( 'click', function () { scrollTabs( 1 ); } );
		nav.addEventListener( 'scroll', updateArrows, { passive: true } );
		if ( 'ResizeObserver' in window ) {
			new ResizeObserver( updateArrows ).observe( nav );
		}
		window.addEventListener( 'resize', updateArrows );

		return {
			element: wrap,

			/**
			 * Replace the tabs.
			 *
			 * @param {Object[]} postTypes - Post types that get a tab (PostTypeEntry, see core.js).
			 */
			setTabs ( postTypes ) {
				nav.innerHTML = '';
				postTypes.forEach( function ( pt ) {
					var btn = el( 'button', {
						type: 'button',
						className: 'npx-bm-pt-tab',
						'data-pt': pt.name,
						title: pt.label + ' (' + pt.name + ')',
					} );
					var label = el( 'span' );
					label.textContent = pt.label;
					btn.appendChild( label );
					btn.addEventListener( 'click', function () { onSelect( pt.name ); } );
					nav.appendChild( btn );
				} );
				updateArrows();
			},

			/**
			 * Mark one tab active and scroll it into view.
			 *
			 * @param {string} slug - Post type slug.
			 */
			setActive ( slug ) {
				Array.from( nav.children ).forEach( function ( btn ) {
					var isActive = btn.dataset.pt === slug;
					btn.classList.toggle( 'active', isActive );
					if ( isActive ) { revealTab( btn ); }
				} );
			},
		};
	}

	npxBm.createPostTypeTabBar = createPostTypeTabBar;
} )();
