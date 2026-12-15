<?php
/**
 * Uninstall handler — removes all plugin data from the database.
 *
 * WordPress calls this file automatically when the plugin is deleted
 * from the Plugins screen. It removes all six wp_options rows created
 * by the plugin so no orphan data is left behind. On multisite the options
 * are removed from every site.
 *
 * Options removed:
 *   - npx_bm_disabled_blocks    (globally disabled blocks)
 *   - npx_bm_categories         (block category overrides)
 *   - npx_bm_disabled_patterns  (disabled block patterns)
 *   - npx_bm_post_type_blocks   (per-post-type disabled blocks)
 *   - npx_bm_visible_post_types (post types shown as tabs)
 *   - npx_bm_db_version         (installed schema version)
 *
 * @since   1.0
 * @package npx-block-manager
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

$npx_bm_options = [
	'npx_bm_disabled_blocks',
	'npx_bm_categories',
	'npx_bm_disabled_patterns',
	'npx_bm_post_type_blocks',
	'npx_bm_visible_post_types',
	'npx_bm_db_version',
];

if ( is_multisite() ) {
	$npx_bm_site_ids = get_sites(
		[
			'fields' => 'ids',
			'number' => 0,
		]
	);

	foreach ( $npx_bm_site_ids as $npx_bm_site_id ) {
		switch_to_blog( $npx_bm_site_id );
		foreach ( $npx_bm_options as $npx_bm_option ) {
			delete_option( $npx_bm_option );
		}
		restore_current_blog();
	}
} else {
	foreach ( $npx_bm_options as $npx_bm_option ) {
		delete_option( $npx_bm_option );
	}
}
