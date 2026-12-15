=== NPX Block Manager ===
Contributors: quaporal
Tags: blocks, block editor, gutenberg, patterns, post types
Requires at least: 6.5
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPL-3.0-or-later
License URI: https://www.gnu.org/licenses/gpl-3.0.html

Manage WordPress blocks, categories, patterns, and per-post-type block restrictions from one settings page.

== Description ==

NPX Block Manager gives administrators control over the block editor from **Settings → Block Manager**:

* **Blocks** – turn blocks, and block variations such as embed providers, on or off globally.
* **Categories** – move blocks to a different inserter category.
* **Patterns** – hide individual patterns, or whole sources: core, remote and uncategorized patterns.
* **Post Types** – restrict blocks for one post type only. Choose which post types get a tab; the tab bar scrolls when there are many.

Developers can lock settings in code with the `npx_bm_disabled_blocks`, `npx_bm_block_categories`, `npx_bm_disabled_patterns`, `npx_bm_post_types`, `npx_bm_server_side_removal` and `npx_bm_user_role` filters. See DOCUMENTATION.md in the plugin folder for the full reference.

== Installation ==

1. Upload the `npx-block-manager` folder to `/wp-content/plugins/`.
2. Activate the plugin through the **Plugins** screen.
3. Open **Settings → Block Manager**.

== Frequently Asked Questions ==

= Who can use the settings page? =

Users with the `activate_plugins` capability. Change it with the `npx_bm_user_role` filter.

= Does disabling a block delete existing content? =

No. The block is removed from the editor, so existing content using it is shown as unsupported in the editor, but nothing is deleted from the database.

= Which post types are listed? =

Post types that have a UI and use the block editor. Media, ACF/SCF internals and similar types are excluded. Adjust the list with the `npx_bm_post_types` filter.

= What happens when I delete the plugin? =

Its options are removed from the database, on every site of a multisite network. Settings applied through filters in your own code are not affected.

== Changelog ==

= 1.0.0 =
* Blocks, Categories, Patterns and Post Types tabs.
* Pattern sources (core, remote, uncategorized) and a scrollable post type tab bar with a visibility panel.
* REST API with validated arguments and proper error responses.
* Translation-ready (text domain `npx-block-manager`).
