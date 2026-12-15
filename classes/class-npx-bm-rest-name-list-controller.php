<?php
/**
 * Base REST controller for name-list settings (blocks and patterns).
 *
 * @package npx-block-manager
 */

/**
 * Toggle and reset endpoints shared by blocks and patterns.
 *
 * A subclass names the list class, the request parameter and the response key,
 * and provides translated messages. The toggle handler adds or removes a single
 * name and returns the full stored list.
 *
 * @since 1.1
 */
abstract class NPX_BM_REST_Name_List_Controller extends NPX_BM_REST_Controller {

	/**
	 * Name of the NPX_BM_Name_List subclass this controller edits.
	 *
	 * @var string
	 */
	const LIST_CLASS = '';

	/**
	 * Request parameter that carries the name, e.g. 'block'.
	 *
	 * @var string
	 */
	const ITEM_PARAM = '';

	/**
	 * Key of the stored list in the toggle response, e.g. 'disabled_blocks'.
	 *
	 * @var string
	 */
	const RESPONSE_KEY = '';

	/**
	 * Route path of the toggle endpoint.
	 *
	 * @var string
	 */
	const TOGGLE_PATH = '';

	/**
	 * Route path of the reset endpoint.
	 *
	 * @var string
	 */
	const RESET_PATH = '';

	/**
	 * Translated message for a completed toggle.
	 *
	 * @since 1.1
	 * @param  string $title   Display title of the item.
	 * @param  bool   $disable True when the item was disabled, false when enabled.
	 * @return string
	 */
	abstract protected function toggle_message( $title, $disable );

	/**
	 * Translated message for a completed reset.
	 *
	 * @since 1.1
	 * @return string
	 */
	abstract protected function reset_message();

	/**
	 * Register the toggle and reset routes.
	 *
	 * @since 1.1
	 */
	public function register_routes() {
		$this->add_route(
			static::TOGGLE_PATH,
			'toggle',
			[
				static::ITEM_PARAM => self::name_arg(),
				'title'            => self::title_arg(),
				'type'             => self::enum_arg( [ 'enable', 'disable' ], 'enable' ),
			]
		);
		$this->add_route( static::RESET_PATH, 'reset' );
	}

	/**
	 * Enable or disable a single item.
	 *
	 * @since 1.1
	 * @param  WP_REST_Request $request Request object.
	 * @return WP_REST_Response
	 */
	public function toggle( WP_REST_Request $request ) {
		$list    = static::LIST_CLASS;
		$name    = $request[ static::ITEM_PARAM ];
		$title   = $request['title'] ? $request['title'] : $name;
		$disable = 'disable' === $request['type'];
		$current = $list::get_disabled();

		if ( $disable ) {
			$current[] = $name;
		} else {
			$current = array_diff( $current, [ $name ] );
		}

		$saved = $list::save( $current );

		return rest_ensure_response(
			[
				'success'            => true,
				'msg'                => $this->toggle_message( $title, $disable ),
				static::RESPONSE_KEY => $saved,
			]
		);
	}

	/**
	 * Re-enable everything that was disabled on the settings page.
	 *
	 * @since 1.1
	 * @return WP_REST_Response
	 */
	public function reset() {
		$list = static::LIST_CLASS;
		$list::reset();

		return rest_ensure_response(
			[
				'success' => true,
				'msg'     => $this->reset_message(),
			]
		);
	}
}
