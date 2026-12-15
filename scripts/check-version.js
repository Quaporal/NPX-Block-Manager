#!/usr/bin/env node
/**
 * Checks that the plugin version is the same everywhere it is written, and
 * prints it. Used by the release build and CI.
 *
 * Usage: npm run check:version
 */
const fs = require( 'fs' );
const path = require( 'path' );

const root = path.resolve( __dirname, '..' );
const read = ( file ) => fs.readFileSync( path.join( root, file ), 'utf8' );

const found = {
	'block-manager.php (Version header)': /^\s*\*\s*Version:\s*(\S+)/m.exec( read( 'block-manager.php' ) ),
	'block-manager.php (NPX_BM_VERSION)': /define\(\s*'NPX_BM_VERSION',\s*'([^']+)'/.exec( read( 'block-manager.php' ) ),
	'readme.txt (Stable tag)': /^Stable tag:\s*(\S+)/m.exec( read( 'readme.txt' ) ),
	'package.json': /"version":\s*"([^"]+)"/.exec( read( 'package.json' ) ),
};

const versions = Object.entries( found ).map( ( [ where, match ] ) => [ where, match ? match[ 1 ] : '(missing)' ] );
const unique = new Set( versions.map( ( [ , v ] ) => v ) );

if ( unique.size !== 1 ) {
	console.error( 'Version mismatch:' );
	versions.forEach( ( [ where, v ] ) => console.error( `  ${ where }: ${ v }` ) );
	process.exit( 1 );
}

console.log( [ ...unique ][ 0 ] );
