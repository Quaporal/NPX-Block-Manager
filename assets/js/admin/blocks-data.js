/**
 * NPX Block Manager admin: helpers that read, expand, sort and group block types.
 *
 * Build-free: loaded with wp_enqueue_script, shares state through `window.npxBm`.
 * See docs/ARCHITECTURE.md.
 *
 * @package
 */
( function () {
	'use strict';

	var npxBm = ( window.npxBm = window.npxBm || {} );
	var EXCLUDED_BLOCKS = npxBm.EXCLUDED_BLOCKS;
	var VARIATION_BLOCKS = npxBm.VARIATION_BLOCKS;
	var escHtml = npxBm.escHtml;
	var loc = npxBm.loc;

	/**
	 * Render a block's icon as an HTML string.
	 *
	 * Handles all icon formats WordPress uses:
	 *   - `{ src: 'dashicons-xxx', foreground: '#hex' }` → dashicon span.
	 *   - `{ src: ReactElement }` → rendered via wp.element.renderToString().
	 *   - `'dashicons-xxx'`       → dashicon span.
	 *   - `ReactElement`          → rendered via wp.element.renderToString().
	 *   - `null/undefined`        → generic placeholder SVG.
	 *
	 * @param {Object} block - Block type object with an `icon` property.
	 * @return {string} HTML string for the icon.
	 */
	function renderIcon( block ) {
		var icon = block.icon;
		if ( ! icon ) { return genericIconSvg(); }

		// Icon can be:
		//   { src: ReactElement|string, foreground: '#hex' }  — plain block icons
		//   ReactElement                                       — embed variation icons
		//   string                                             — dashicons slug
		var src, fg;
		if ( typeof icon === 'object' && icon !== null && 'src' in icon ) {
			src = icon.src;
			fg  = icon.foreground || '';
		} else {
			src = icon;
			fg  = '';
		}

		var fgStyle = fg ? ' style="color:' + escHtml( fg ) + '"' : '';

		if ( typeof src === 'string' ) {
			var cls = src.indexOf( 'dashicons-' ) === 0 ? src : ( 'dashicons-' + src );
			return '<span class="dashicons ' + escHtml( cls ) + '"' + fgStyle + '></span>';
		}
		if ( src && window.wp && wp.element && wp.element.renderToString ) {
			try {
				var html = wp.element.renderToString( src );
				if ( html ) { return '<span' + fgStyle + '>' + html + '</span>'; }
			} catch {
				/* fall through to the generic icon */
			}
		}
		return genericIconSvg();
	}

	/**
	 * Return a generic placeholder SVG icon for blocks with no icon defined.
	 *
	 * @return {string} SVG markup string.
	 */
	function genericIconSvg() {
		return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><rect x="4" y="4" width="16" height="16" rx="2" fill="currentColor" opacity=".25"/></svg>';
	}

	/**
	 * Sort an array of block objects alphabetically by title (case-insensitive).
	 *
	 * @param {Object[]} blocks - Array of block type objects.
	 * @return {Object[]} New sorted array (original is not mutated).
	 */
	function sortBlocksAlpha( blocks ) {
		return blocks.slice().sort( function ( a, b ) {
			var ta = ( a.title || a.name ).toUpperCase();
			var tb = ( b.title || b.name ).toUpperCase();
			if ( ta === tb ) { return 0; }
			return ta < tb ? -1 : 1;
		} );
	}

	/**
	 * Get all visible (non-internal) block types from the registry.
	 *
	 * Filters out hidden blocks (inserter: false), internal blocks
	 * (EXCLUDED_BLOCKS), and optionally any additional names in `alsoExclude`.
	 * Returns the result sorted alphabetically.
	 *
	 * @param {string[]|null} alsoExclude - Additional block names to exclude.
	 * @return {Object[]} Sorted array of block type objects.
	 */
	function getVisibleBlocks( alsoExclude ) {
		var all = wp.blocks.getBlockTypes();
		return sortBlocksAlpha(
			all.filter( function ( b ) {
				if ( b.supports && b.supports.inserter === false ) { return false; }
				if ( EXCLUDED_BLOCKS.indexOf( b.name ) !== -1 ) { return false; }
				if ( alsoExclude && alsoExclude.indexOf( b.name ) !== -1 ) { return false; }
				return true;
			} )
		);
	}

	/**
	 * Expand variation blocks into individual toggleable items.
	 *
	 * For blocks in VARIATION_BLOCKS (core/embed, core/paragraph, core/heading),
	 * inserts each variation as a separate pseudo-block after the parent, with a
	 * compound name format: 'variation;<parentName>;<variationName>'.
	 *
	 * This allows users to disable individual embed variations (e.g. YouTube,
	 * Twitter) independently.
	 *
	 * @param {Object[]} blocks - Flat array of block type objects.
	 * @return {Object[]} Expanded array with variations as top-level entries.
	 */
	function expandVariations( blocks ) {
		var result = [];
		blocks.forEach( function ( block ) {
			result.push( block );
			if ( VARIATION_BLOCKS.indexOf( block.name ) !== -1 && block.variations && block.variations.length ) {
				block.variations.forEach( function ( v ) {
					if ( v.title === block.title ) { return; } // skip same-title
					result.push( Object.assign( {}, v, {
						name: 'variation;' + block.name + ';' + v.name,
						variation: block.name,
						prefix: block.title,
						category: block.category,
					} ) );
				} );
			}
		} );
		return result;
	}

	/**
	 * Get WordPress block categories sorted alphabetically, excluding 'reusable'.
	 *
	 * @return {Object[]} Sorted array of category objects ({slug, title}).
	 */
	function getSortedCategories() {
		var cats = wp.blocks.getCategories().filter( function ( c ) {
			return c.slug !== 'reusable';
		} );
		return cats.slice().sort( function ( a, b ) {
			var ta = ( a.title || a.slug ).toUpperCase();
			var tb = ( b.title || b.slug ).toUpperCase();
			if ( ta === tb ) { return 0; }
			return ta < tb ? -1 : 1;
		} );
	}

	/**
	 * Group a flat array of blocks into a category map.
	 *
	 * Blocks without a category are placed in 'uncategorized'. Any category
	 * that appears in the blocks but not in `catOrder` is appended to the end.
	 *
	 * @param {Object[]} blocks   - Flat array of block objects.
	 * @param {string[]} catOrder - Ordered array of category slugs.
	 * @return {Object} Map of category slug → array of block objects.
	 */
	function groupByCategory( blocks, catOrder ) {
		var map = {};
		blocks.forEach( function ( b ) {
			var cat = b.category || 'uncategorized';
			if ( ! map[ cat ] ) { map[ cat ] = []; }
			map[ cat ].push( b );
		} );
		// Ensure any extra categories appear at the end.
		blocks.forEach( function ( b ) {
			var cat = b.category || 'uncategorized';
			if ( catOrder.indexOf( cat ) === -1 ) { catOrder.push( cat ); }
		} );
		return map;
	}

	/**
	 * Apply filtered category remappings from `npx_bm_localize.filteredCategoriesAll`.
	 *
	 * When a theme/code filter overrides a block's category, this function
	 * applies those overrides to the block objects before rendering. It also
	 * stores the original category so the Categories tab can display a "reset"
	 * state.
	 *
	 * @param {Object[]} blocks - Array of block type objects.
	 * @return {Object[]} Blocks with category overrides applied.
	 */
	function applyFilteredCategories( blocks ) {
		var filtered = loc.filteredCategoriesAll || [];
		if ( ! filtered.length ) { return blocks; }
		return blocks.map( function ( b ) {
			var match = filtered.find( function ( f ) { return f.block === b.name; } );
			if ( match ) {
				return Object.assign( {}, b, {
					originalCategory: b.category,
					category: match.cat,
				} );
			}
			return b;
		} );
	}

	/* ---- Shared with the other admin files ---- */
	npxBm.renderIcon = renderIcon;
	npxBm.getVisibleBlocks = getVisibleBlocks;
	npxBm.expandVariations = expandVariations;
	npxBm.getSortedCategories = getSortedCategories;
	npxBm.groupByCategory = groupByCategory;
	npxBm.applyFilteredCategories = applyFilteredCategories;
} )();
