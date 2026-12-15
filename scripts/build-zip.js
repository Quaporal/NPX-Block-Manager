#!/usr/bin/env node
/**
 * Builds dist/npx-block-manager-<version>.zip from the committed files.
 *
 * What is left out of the zip is listed in .gitattributes (`export-ignore`),
 * because the zip is made with `git archive`. Commit your changes first:
 * uncommitted files are not included.
 *
 * Usage: npm run build:zip
 */
const { execFileSync } = require( 'child_process' );
const fs = require( 'fs' );
const path = require( 'path' );

const root = path.resolve( __dirname, '..' );
const version = execFileSync( process.execPath, [ path.join( __dirname, 'check-version.js' ) ], { encoding: 'utf8' } ).trim();

const dist = path.join( root, 'dist' );
fs.mkdirSync( dist, { recursive: true } );
const out = path.join( dist, `npx-block-manager-${ version }.zip` );

execFileSync(
	'git',
	[ 'archive', '--format=zip', '--prefix=npx-block-manager/', '-o', out, 'HEAD' ],
	{ cwd: root, stdio: 'inherit' }
);

console.log( `Built ${ path.relative( root, out ) }` );
