/**
 * NPX Block Manager admin: "Post types" visibility panel.
 *
 * A button in the Post Types header that opens a panel with one switch per
 * manageable post type. Only switched-on post types get a tab. The choice is
 * saved through `npx_bm/post_types_visible`.
 *
 * Build-free: loaded with wp_enqueue_script, shares state through `window.npxBm`.
 *
 * @package
 */
( function () {
	'use strict';

	var npxBm = ( window.npxBm = window.npxBm || {} );
	var __ = wp.i18n.__;
	var escHtml = npxBm.escHtml;
	var el = npxBm.el;
	var apiFetch = npxBm.apiFetch;
	var notify = npxBm.notify;
	var networkError = npxBm.networkError;

	/**
	 * Create the visibility button and its panel.
	 *
	 * @param {Function} getPostTypes - Returns the current PostTypeEntry[] (all manageable post types; see core.js).
	 * @param {Function} onSaved      - Called with the new PostTypeEntry[] after a successful save.
	 * @return {{ button: HTMLElement, panel: HTMLElement }} Elements to place in the header.
	 */
	function createVisibilityPanel( getPostTypes, onSaved ) {
		var button = el( 'button', {
			type: 'button',
			className: 'npx-bm-btn button',
			title: __( 'Choose which post types get a tab', 'npx-block-manager' ),
			'aria-expanded': 'false',
			'aria-controls': 'npx-bm-pt-panel',
		}, '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
			'<path d="M4 7h10M18 7h2M4 17h2M10 17h10" stroke="#999999" stroke-width="2" stroke-linecap="round"/>' +
			'<circle cx="16" cy="7" r="2" stroke="#999999" stroke-width="2"/>' +
			'<circle cx="8" cy="17" r="2" stroke="#999999" stroke-width="2"/></svg><span>' + escHtml( __( 'Post types', 'npx-block-manager' ) ) + '</span>' );

		var list = el( 'div', { className: 'npx-bm-pt-panel__list' } );
		var saveBtn = el( 'button', { type: 'button', className: 'npx-bm-btn npx-bm-btn--primary' } );
		var cancelBtn = el( 'button', { type: 'button', className: 'npx-bm-btn' } );
		saveBtn.textContent = __( 'Save', 'npx-block-manager' );
		cancelBtn.textContent = __( 'Cancel', 'npx-block-manager' );

		var selectAll = el( 'button', { type: 'button', className: 'npx-bm-pt-panel__link' } );
		var selectNone = el( 'button', { type: 'button', className: 'npx-bm-pt-panel__link' } );
		selectAll.textContent = __( 'Select all', 'npx-block-manager' );
		selectNone.textContent = __( 'Select none', 'npx-block-manager' );

		var title = el( 'h3', { className: 'npx-bm-pt-panel__title' } );
		title.textContent = __( 'Post type tabs', 'npx-block-manager' );

		var intro = el( 'p', { className: 'npx-bm-pt-panel__intro' } );
		intro.textContent = __( 'Only post types switched on get a tab. Restrictions already saved for a hidden post type keep applying in the editor.', 'npx-block-manager' );

		var panel = el( 'div', { id: 'npx-bm-pt-panel', className: 'npx-bm-pt-panel', hidden: 'hidden' }, [
			title,
			intro,
			el( 'div', { className: 'npx-bm-pt-panel__bulk' }, [ selectAll, selectNone ] ),
			list,
			el( 'div', { className: 'npx-bm-pt-panel__actions' }, [ cancelBtn, saveBtn ] ),
		] );

		function rows() {
			return Array.from( list.querySelectorAll( '.npx-bm-pt-panel__item' ) );
		}

		function setRowOn( row, on ) {
			row.setAttribute( 'aria-checked', on ? 'true' : 'false' );
			row.querySelector( '.npx-bm-block-switch' ).classList.toggle( 'disabled', ! on );
		}

		/** Rebuild the rows from the current post types (called each time the panel opens). */
		function renderList() {
			list.innerHTML = '';
			getPostTypes().forEach( function ( pt ) {
				var row = el( 'button', {
					type: 'button',
					role: 'switch',
					className: 'npx-bm-pt-panel__item',
					'data-pt': pt.name,
				} );
				var text = el( 'span', { className: 'npx-bm-pt-panel__text' } );
				var name = el( 'span', { className: 'npx-bm-pt-panel__name' } );
				var slug = el( 'span', { className: 'npx-bm-pt-panel__slug' } );
				name.textContent = pt.label;
				slug.textContent = pt.name;
				text.appendChild( name );
				text.appendChild( slug );
				row.appendChild( text );
				row.insertAdjacentHTML(
					'beforeend',
					'<span class="npx-bm-block-switch"><span class="npx-bm-block-switch--inner"><span></span></span></span>'
				);
				setRowOn( row, pt.visible !== false );
				row.addEventListener( 'click', function () {
					setRowOn( row, row.getAttribute( 'aria-checked' ) !== 'true' );
				} );
				list.appendChild( row );
			} );
		}

		function setOpen( open ) {
			if ( open ) { renderList(); }
			panel.hidden = ! open;
			button.setAttribute( 'aria-expanded', open ? 'true' : 'false' );
		}

		button.addEventListener( 'click', function () { setOpen( panel.hidden ); } );
		cancelBtn.addEventListener( 'click', function () { setOpen( false ); button.focus(); } );
		selectAll.addEventListener( 'click', function () { rows().forEach( function ( r ) { setRowOn( r, true ); } ); } );
		selectNone.addEventListener( 'click', function () { rows().forEach( function ( r ) { setRowOn( r, false ); } ); } );
		document.addEventListener( 'click', function ( e ) {
			if ( ! panel.hidden && ! panel.contains( e.target ) && ! button.contains( e.target ) ) { setOpen( false ); }
		} );
		document.addEventListener( 'keydown', function ( e ) {
			if ( e.key === 'Escape' && ! panel.hidden ) { setOpen( false ); button.focus(); }
		} );

		saveBtn.addEventListener( 'click', function () {
			var names = rows()
				.filter( function ( r ) { return r.getAttribute( 'aria-checked' ) === 'true'; } )
				.map( function ( r ) { return r.dataset.pt; } );
			if ( ! names.length ) {
				notify( __( 'Select at least one post type.', 'npx-block-manager' ), false );
				return;
			}
			saveBtn.setAttribute( 'disabled', 'disabled' );
			apiFetch( 'npx_bm/post_types_visible', { post_types: names } )
				.then( function ( data ) {
					saveBtn.removeAttribute( 'disabled' );
					if ( ! data || ! data.success ) {
						notify( ( data && data.msg ) || __( 'Error saving.', 'npx-block-manager' ), false );
						return;
					}
					onSaved( data.post_types );
					setOpen( false );
					notify( __( 'Post type tabs updated.', 'npx-block-manager' ), true );
				} )
				.catch( function () {
					saveBtn.removeAttribute( 'disabled' );
					networkError();
				} );
		} );

		return { button, panel };
	}

	npxBm.createVisibilityPanel = createVisibilityPanel;
} )();
