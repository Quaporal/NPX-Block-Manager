<?php
/**
 * Base class for the REST controllers.
 *
 * @package npx-block-manager
 */

/**
 * Shared behaviour of every REST controller: route registration, argument
 * validation and error responses.
 *
 * All routes live in the `npx_bm` namespace, use POST, require
 * NPX_Block_Manager::has_access() and declare their arguments, so handlers can
 * trust `$request['name']`. See docs/REST-API.md for the endpoints.
 *
 * @since 1.1
 */
abstract class NPX_BM_REST_Controller {

	/**
	 * REST namespace shared by all routes.
	 *
	 * @var string
	 */
	const REST_NAMESPACE = 'npx_bm';

	/**
	 * Register this controller's routes. Called on `rest_api_init`.
	 *
	 * @since 1.1
	 */
	abstract public function register_routes();

	/**
	 * Register one POST route handled by a method of this controller.
	 *
	 * @since 1.1
	 * @param string $path   Route path, e.g. '/toggle'.
	 * @param string $method Name of the handler method on this class.
	 * @param array  $args   Argument schema (type, enum, validate/sanitize callbacks).
	 */
	protected function add_route( $path, $method, array $args = [] ) {
		register_rest_route(
			self::REST_NAMESPACE,
			$path,
			[
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => [ $this, $method ],
				'permission_callback' => [ 'NPX_Block_Manager', 'has_access' ],
				'args'                => $args,
			]
		);
	}

	/**
	 * Argument schema for a block, pattern or variation name.
	 *
	 * @since 1.1
	 * @param  bool $required Whether the argument is required.
	 * @return array
	 */
	protected static function name_arg( $required = true ) {
		return [
			'type'              => 'string',
			'required'          => $required,
			'validate_callback' => [ __CLASS__, 'validate_item_name' ],
		];
	}

	/**
	 * Argument schema for an optional display title (used in messages).
	 *
	 * @since 1.1
	 * @return array
	 */
	protected static function title_arg() {
		return [
			'type'              => 'string',
			'default'           => '',
			'sanitize_callback' => 'sanitize_text_field',
		];
	}

	/**
	 * Argument schema for a choice between fixed values.
	 *
	 * @since 1.1
	 * @param  string[] $values        Allowed values.
	 * @param  string   $default_value Default value.
	 * @return array
	 */
	protected static function enum_arg( array $values, $default_value ) {
		return [
			'type'    => 'string',
			'enum'    => $values,
			'default' => $default_value,
		];
	}

	/**
	 * Check that a value is a valid block, pattern or variation name.
	 *
	 * Accepted: `namespace/slug` (also the reserved `npx_bm/...` virtual
	 * patterns) and `variation;namespace/slug;variation`.
	 *
	 * @since 1.1
	 * @param  mixed $value Value to check.
	 * @return bool
	 */
	public static function validate_item_name( $value ) {
		return is_string( $value ) && 1 === preg_match(
			'#^(?:variation;[A-Za-z0-9_-]+/[A-Za-z0-9_-]+;[A-Za-z0-9_.-]+|[A-Za-z0-9_-]+/[A-Za-z0-9_-]+)$#',
			$value
		);
	}

	/**
	 * Check that a value is an array of valid names.
	 *
	 * @since 1.1
	 * @param  mixed $value Value to check.
	 * @return bool
	 */
	public static function validate_item_names( $value ) {
		if ( ! is_array( $value ) ) {
			return false;
		}
		foreach ( $value as $name ) {
			if ( ! self::validate_item_name( $name ) ) {
				return false;
			}
		}
		return true;
	}

	/**
	 * Check that a value is the slug of a registered post type.
	 *
	 * @since 1.1
	 * @param  mixed $value Value to check.
	 * @return bool
	 */
	public static function validate_post_type( $value ) {
		return is_string( $value ) && post_type_exists( $value );
	}

	/**
	 * Build a REST error. The admin JS shows its `message`.
	 *
	 * @since 1.1
	 * @param  string $code    Machine-readable error code.
	 * @param  string $message Human-readable message.
	 * @param  int    $status  HTTP status code.
	 * @return WP_Error
	 */
	protected static function error( $code, $message, $status = 400 ) {
		return new WP_Error( $code, $message, [ 'status' => $status ] );
	}
}
