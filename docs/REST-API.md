# REST API

Namespace: `npx_bm` → base URL `/wp-json/npx_bm/…` (use `npx_bm_localize.root` in the settings page). Routes are registered by the controller classes `NPX_BM_REST_*` in `classes/` (`NPX_BM_REST_Controller` is the base; it also holds the shared validators). See also [DATA-MODEL.md](./DATA-MODEL.md) for the stored shapes.

## Conventions

- **Method:** every route is `POST` (`WP_REST_Server::CREATABLE`).
- **Body:** JSON (`Content-Type: application/json`).
- **Auth:** logged-in cookie session **plus** the `X-WP-Nonce` header (`npx_bm_localize.nonce`). The user must pass `NPX_Block_Manager::has_access()`: capability `activate_plugins`, changeable with the `npx_bm_user_role` filter ([HOOKS.md](./HOOKS.md)).
- **Validation:** each route declares `args`. Block, pattern and variation names must match the name regex in [DATA-MODEL.md](./DATA-MODEL.md#2-name-formats); post types must exist.
- **Success:** HTTP 200 with `{ "success": true, … }`.
- **Errors:** a standard WordPress REST error (`{ "code", "message", "data": { "status" } }`). The admin JS shows `message`.

| Status | When | `code` examples |
|---|---|---|
| 400 | Invalid or missing parameter, or nothing to do | `rest_invalid_param`, `rest_missing_callback_param`, `npx_bm_nothing_to_process`, `npx_bm_missing_category`, `npx_bm_missing_post_type`, `npx_bm_no_post_types` |
| 401 | Not authenticated (or missing nonce) | `rest_forbidden` |
| 403 | Authenticated but not allowed, or bad nonce | `rest_forbidden`, `rest_cookie_invalid_nonce` |
| 404 | Wrong method or path | `rest_no_route` |

Messages (`msg`) are plain text, translated on the server, and may contain the item title.

## Blocks

### `POST /toggle`

Disable or enable one block (or variation).

| Arg | Type | Required | Notes |
|---|---|---|---|
| `block` | string | yes | Block or variation name |
| `title` | string | no | Display title, used in the message |
| `type` | `enable` \| `disable` | no | Default `enable` |

Response: `{ "success": true, "msg": "Verse block disabled", "disabled_blocks": [ … ] }` — the full stored list.

### `POST /blocks_reset`

Deletes the `npx_bm_disabled_blocks` option. No args. Response: `{ "success": true, "msg": "…" }`. Blocks disabled by the filter are unaffected.

## Bulk (blocks or patterns)

### `POST /bulk_process`

Enable or disable a list of names at once (the toggles in category headings).

| Arg | Type | Required | Notes |
|---|---|---|---|
| `blocks` | string[] | yes (non-empty) | Names to process; each must be a valid name |
| `type` | `blocks` \| `patterns` | no | Default `blocks`. Chooses the option to edit |
| `direction` | `enable` \| `disable` | no | Default `enable` |

Names covered by the matching filter are never added to the option. Response: `{ "success": true, "msg": "…", "disabled": [ … ] }` (the full stored list for that type). An empty `blocks` list returns `400 npx_bm_nothing_to_process`.

## Categories

### `POST /category_update`

| Arg | Type | Required | Notes |
|---|---|---|---|
| `type` | `add` \| `remove` | no | Default `add`. `remove` reverts the block to its default category |
| `block` | string | yes | Block name |
| `title` | string | no | Display title |
| `category` | string | for `add` | Category slug (`sanitize_key`). Missing → `400 npx_bm_missing_category` |

Replaces any existing override for the block. Response: `{ "success": true, "msg": "…", "categories": [ {block, cat}, … ] }`.

### `POST /category_reset`

Deletes the `npx_bm_categories` option. No args.

## Patterns

### `POST /pattern`

Disable or enable one pattern or virtual pattern.

| Arg | Type | Required | Notes |
|---|---|---|---|
| `pattern` | string | yes | Pattern name, e.g. `core/query-standard-posts` or `npx_bm/core-patterns` |
| `title` | string | no | Display title |
| `type` | `enable` \| `disable` | no | Default `enable` |

Response: `{ "success": true, "msg": "…", "disabled_patterns": [ … ] }`.

### `POST /patterns_reset`

Deletes the `npx_bm_disabled_patterns` option. No args.

## Post types

### `POST /post_type_save`

Replace the disabled-block list of one post type.

| Arg | Type | Required | Notes |
|---|---|---|---|
| `post_type` | string | yes | Must be a registered post type |
| `blocks` | string[] | no | Full list (not a diff). Default `[]` |

Response: `{ "success": true, "blocks": [ … ] }` (sanitized, de-duplicated).

### `POST /post_type_reset`

| Arg | Type | Required | Notes |
|---|---|---|---|
| `post_type` | string | one of | Reset one post type |
| `all` | boolean | one of | `true` resets every post type |

Neither given → `400 npx_bm_missing_post_type`. Response: `{ "success": true }`.

### `POST /post_types_visible`

Choose which post types get a tab on the Post Types tab.

| Arg | Type | Required | Notes |
|---|---|---|---|
| `post_types` | string[] | yes | Slugs to show. Unknown slugs are dropped; at least one valid slug is required, otherwise `400 npx_bm_no_post_types` |

If the selection equals every manageable post type, the stored option is deleted (all are shown). Response: `{ "success": true, "post_types": [ {name, label, visible}, … ] }`.

## Calling the API by hand

From the browser console on the settings page:

```js
fetch( npx_bm_localize.root + 'npx_bm/toggle', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': npx_bm_localize.nonce },
  body: JSON.stringify( { block: 'npxtest/x', title: 'Test', type: 'disable' } ),
} ).then( ( r ) => r.json() ).then( console.log );
```

Use throwaway names such as `npxtest/x` and undo the change afterwards.

## Adding an endpoint

1. Add a method to an existing controller in `classes/class-npx-bm-rest-*.php`, or create a new `class-npx-bm-rest-<name>.php` extending `NPX_BM_REST_Controller` and list it in `NPX_Block_Manager::REST_CONTROLLERS`.
2. In `register_routes()` call `$this->add_route( '/path', 'method_name', [ …args… ] )`. It adds the POST method and the `has_access` permission check; build `args` with `self::name_arg()`, `self::title_arg()`, `self::enum_arg()` or declare them in full (type, enum, `validate_callback`, `sanitize_callback`).
3. Return `rest_ensure_response( [ 'success' => true, … ] )` or `self::error( $code, __( '…', 'npx-block-manager' ), $status )`. Store data through the settings classes (`save()`), not with `update_option()` directly.
4. Document it here and, if it changes stored data, in [DATA-MODEL.md](./DATA-MODEL.md).
