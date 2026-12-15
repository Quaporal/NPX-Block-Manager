const wordpress = require( '@wordpress/eslint-plugin' );
const globals = require( 'globals' );

module.exports = [
	{ ignores: [ 'node_modules/**', 'vendor/**' ] },
	...wordpress.configs.recommended,
	{
		files: [ 'assets/js/**/*.js' ],
		languageOptions: {
			// Plain browser scripts (no build step): IIFEs that use the `wp` globals.
			ecmaVersion: 2022,
			sourceType: 'script',
			globals: {
				...globals.browser,
				wp: 'readonly',
				npx_bm_localize: 'readonly',
				npx_bm_editor: 'readonly',
			},
		},
		rules: {
			'@wordpress/i18n-text-domain': [
				'error',
				{ allowedTextDomain: 'npx-block-manager' },
			],
			// The admin UI is deliberately plain ES5-style script (no build step).
			// Reformatting or converting `var` would rewrite the whole file.
			'prettier/prettier': 'off',
			'no-var': 'off',
			// Native confirm() is used on purpose for destructive reset actions.
			'no-alert': 'off',
			// Callback parameters are documented as plain `Function`.
			'jsdoc/reject-function-type': 'off',
		},
	},
];
