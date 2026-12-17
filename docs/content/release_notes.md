# Release Notes

## 9.0.0

**Bug Fixes**

* WebSocket subscriptions reject if the initial connection fails. Established subscriptions retry indefinitely after a disconnect with exponential backoff, up to a one-minute delay between attempts, until the socket reconnects or the gateway is disposed.
* Removed an extra path parameter from `createWatchlist()`.
* `querySymbol()` and `deleteSymbol()` now URL-encode symbols in request paths.
* The browser example now sends sorting settings in the format the Edit Preferences endpoint expects.

**Technical Enhancements**

* Converted promise chains to `async`/`await`.
* Raised the minimum supported Node.js version to 24.
* Migrated the SDK from CommonJS to ES modules (ESM).
* SDK import paths no longer use the `lib/` prefix.
* S3 uploads for documentation and browser examples set the `public-read` ACL explicitly.
* Migrated the browser example to Vue's `createApp` API.
* Added the [`@aws-sdk/credential-providers`](https://www.npmjs.com/package/@aws-sdk/credential-providers) development dependency.
* Added the [`vue3-json-viewer`](https://www.npmjs.com/package/vue3-json-viewer) development dependency.
* Updated the [`@barchart/common-js`](https://www.npmjs.com/package/@barchart/common-js) package to the latest major version.
* Updated the [`uuid`](https://github.com/uuidjs/uuid) package to the latest major version.
* Updated the [`eslint`](https://eslint.org/) package to the latest major version.
* Updated the [`gulp-awspublish`](https://www.npmjs.com/package/gulp-awspublish) package to the latest major version.
* Updated the [`css-loader`](https://www.npmjs.com/package/css-loader) package to the latest major version.
* Updated the [`gulp`](https://www.npmjs.com/package/gulp) package to the latest major version.
* Updated the [`gulp-rename`](https://www.npmjs.com/package/gulp-rename) package to the latest major version.
* Updated the [`gulp-replace`](https://www.npmjs.com/package/gulp-replace) package to the latest major version.
* Updated the [`style-loader`](https://www.npmjs.com/package/style-loader) package to the latest major version.
* Updated the [`vue`](https://www.npmjs.com/package/vue) package to the latest major version.
* Updated the [`vue-loader`](https://www.npmjs.com/package/vue-loader) package to the latest major version.
* Updated the [`webpack`](https://www.npmjs.com/package/webpack) package to the latest major version.
* Updated the [`webpack-cli`](https://www.npmjs.com/package/webpack-cli) package to the latest major version.
* Updated the [`webpack-dev-server`](https://www.npmjs.com/package/webpack-dev-server) package to the latest major version.
* Removed the [`@babel/core`](https://babeljs.io/docs/babel-core) dependency.
* Removed the [`babel-loader`](https://github.com/babel/babel-loader) dependency.
* Removed the [`babelify`](https://github.com/babel/babelify) dependency.
* Removed the [`browserify`](https://github.com/browserify/browserify) dependency.
* Removed the [`glob`](https://github.com/isaacs/node-glob) dependency.
* Removed the [`gulp-jasmine`](https://github.com/sindresorhus/gulp-jasmine) dependency.
* Removed the [`gulp-jshint`](https://github.com/spalger/gulp-jshint) dependency.
* Removed the [`jshint`](https://jshint.com/) dependency.
* Removed the [`vinyl-buffer`](https://github.com/hughsk/vinyl-buffer) dependency.
* Removed the [`vinyl-source-stream`](https://github.com/hughsk/vinyl-source-stream) dependency.
* Removed the [`aws-sdk`](https://www.npmjs.com/package/aws-sdk) dependency.
* Removed the [`vue-json-viewer`](https://www.npmjs.com/package/vue-json-viewer) dependency.
* Removed the [`vue-template-compiler`](https://www.npmjs.com/package/vue-template-compiler) dependency.

## 8.5.3
**Bug Fixes**

* Corrected `WatchlistGateway.addSymbol` function — the `index` parameter is now obeyed.

**Technical Enhancements**

* Updated the [`uuid`](https://github.com/uuidjs/uuid) package to the next major version.
* Updated AWS CodeBuild integration to use Node.js version 20.

## 8.5.2
**No Functional Changes**

* Updated the OpenAPI file, adding a description for the `/service` endpoint.
* Updated documentation, adding a `Testing Your Tokens` section to the `Key Concepts > Security` page.

## 8.5.1
**Technical Enhancements**

* Upgraded to the latest major version of the [`uuid`](https://www.npmjs.com/package/uuid) library.

**Other**

* Corrected minor grammatical errors in documentation.

## 8.5.0
**New Features**

* Added the `WatchlistGateway.readWatchlist` function, allowing consumers to read a single watchlist (given its identifier).
* Updated the OpenAPI documentation, describing a new endpoint that allows consumers to read a single watchlist.
* Updated the OpenAPI documentation, describing a new query parameter which can be used to read watchlist metadata only, saving some bandwidth.


## 8.4.3
**Technical Enhancements**

* Updated `barchart/common-js` to the v4.9.0.
* Updated `gulp` script.

## 8.4.2
**Technical Enhancements**

* Add `.npmignore` file to reduce size of NPM package. The `docs`, `test`, and `example` folders are no longer included in the published package.

## 8.4.1
**Bug Fixes**

* Authorization observers are now notified of authorization successes (in addition to authorization failures).

## 8.4.0
**New Features**

* Added ```WatchlistGateway.registerAuthorizationObserver``` function which notifies callbacks when operations fail due to entitlement problems.

## 8.3.3
**No Functional Changes**

* Update OpenAPI definition to refer to latest version of the Watchlist API (5.1.0).

## 8.3.2
**No Functional Changes**

* Update SDK documentation (adding `Import` and `File` attributes).

## 8.2.4
**Other**

* Updated hostname for _admin_ environment.
* Updated hostname for WebSocket connections.

## 8.2.3
**No Functional Changes**

* Added Data Structures section to documentation. Documentation is complete.

## 8.2.1
**No Functional Changes**

* Documentation Updated
  * Completed JavaScript example code to Quick Start section.
  * Completed JavaScript example code to Security section.
  * Added description of example applications to Quick Start section.
  * Other miscellaneous clarifications.
* Example Application Added for Node.js

## 8.2.0
**New Features**

* The example application now allows the user to specify a user to impersonate (in the _test_ environment only).

## 8.1.0
**New Features**

* Added ```JwtProvider.forAdmin``` function.

## 8.0.0
**Breaking Changes**

* The backend WebSocket connection has been updated. No code change is required in consumer code.

## 7.1.0
**New Features**

* Added static factory function for ```JwtProvider``` class.

**Other**

* Improved refresh logic for JWT.

## 7.0.0
**Breaking Changes**

* The mechanism for passing JSON Web Tokens to the ```WatchlistGateway``` has changed. Consumers are now required to provide ```JwtProvider``` instances instead of ```RequestInterceptor``` instances. Here are the specifics:
  * The ```RequestInterceptor``` argument was replaced with a ```JwtProvider``` argument on static factory functions (e.g. ```WatchlistGateway.forProduction```).
  * The ```RequestInterceptor``` argument was removed from the ```WatchlistGateway``` constructor.
  * The ```WatchlistGateway.start``` function was renamed to ```WatchlistGateway.connect``` and now has a ```JwtProvider``` argument.
  * The ```JwtGateway``` and ```JwtEndpoint``` classes were removed.
  * Static factory functions for impersonating users in the ```test``` and ```development``` environments were added. See ```JwtProvider.forTest``` and ```JwtProvider.forDevelopment```.

## 5.0.2
**Bug Fixes**

* Corrected missing dependency which caused ```WatchlistGateway``` to be completely inoperable.

## 5.0.1
**New Features**

* An optional ```index``` parameter was added to the ```WatchlistGateway.addSymbol``` function.

## 5.0.0
**Breaking Changes**

* The function signature of ```WatchlistGateway.editWatchlist``` changed. The ```watchlistId``` argument was removed. The watchlist identifier must be present on the ```watchlist``` argument as ```watchlist.id```.

## 4.0.0
**Breaking Changes**

* Renamed ```WatchlistGateway.subscribe``` function to ```WatchlistGateway.subscribeWatchlists```.
* Removed ```WatchlistGateway.clientId``` property.

## 3.3.2
**Bug Fixes**

* Implemented ```WatchlistGateway.querySymbol``` function, previous version was a stub.

**Other**

* Auto-generated SDK documentation.

## 3.3.0
**New Features**

* Added ```WatchlistGateway.querySymbol``` function, listing all watchlists which contain a specific symbol.

**Changes and Bug Fixes**

* Refactored WebSocket connections.
* Removed functions which should never have been public (```WatchlistGateway.setupWebsocket``` and ```WatchlistGateway.connectWebsocket```).

## 3.2.1
**Changes**

* Fixed a typo. `testtHostForWebSocket` has been renamed to `testHostForWebSocket` in `lib/common/Configuration.js` file.


## 3.2.0
**Non-functional Changes**

* Added example page.
