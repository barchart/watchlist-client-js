import { v4 as uuid } from 'uuid';

import * as assert from '@barchart/common-js/lang/assert.js';
import Disposable from '@barchart/common-js/lang/Disposable.js';
import Enum from '@barchart/common-js/lang/Enum.js';
import Event from '@barchart/common-js/messaging/Event.js';
import * as is from '@barchart/common-js/lang/is.js';
import * as promise from '@barchart/common-js/lang/promise.js';

import EndpointBuilder from '@barchart/common-js/api/http/builders/EndpointBuilder.js';
import Gateway from '@barchart/common-js/api/http/Gateway.js';
import ProtocolType from '@barchart/common-js/api/http/definitions/ProtocolType.js';
import ErrorInterceptor from '@barchart/common-js/api/http/interceptors/ErrorInterceptor.js';
import FailureReason from '@barchart/common-js/api/failures/FailureReason.js';
import FailureType from '@barchart/common-js/api/failures/FailureType.js';
import RequestInterceptor from '@barchart/common-js/api/http/interceptors/RequestInterceptor.js';
import ResponseInterceptor from '@barchart/common-js/api/http/interceptors/ResponseInterceptor.js';
import VerbType from '@barchart/common-js/api/http/definitions/VerbType.js';
import Scheduler from '@barchart/common-js/timing/Scheduler.js';

import Configuration from '../common/Configuration.js';
import JwtProvider from '../security/JwtProvider.js';

const REST_API_SECURE_PROTOCOL = 'https';
const REST_API_SECURE_PORT = 443;

const WEBSOCKET_SECURE_PROTOCOL = 'wss';

const WEBSOCKET_STATE_IDLE = 'IDLE';
const WEBSOCKET_STATE_DISCONNECTED = 'DISCONNECTED';
const WEBSOCKET_STATE_CONNECTING = 'CONNECTING';
const WEBSOCKET_STATE_CONNECTED = 'CONNECTED';

const WEBSOCKET_RECONNECT_DELAY = 1000;
const WEBSOCKET_RECONNECT_MAXIMUM_DELAY = 60000;

/**
 * The **central component of the SDK**. It is responsible for connecting to Barchart's
 * Watchlist Service. It can be used to query, edit, and delete watchlists.
 *
 * @public
 * @exported
 * @param {String} protocol - The protocol of the Watchlist web service (either http or https).
 * @param {String} host - The hostname of the Watchlist web service.
 * @param {Number} port - The TCP port number of the Watchlist web service.
 * @param {String} environment - A description of the environment we're connecting to.
 * @param {String=} webSocketProtocol - The protocol of the Watchlist subscription service (either ws or wss).
 * @param {String=} webSocketHost - The hostname of the Watchlist subscription service.
 * @extends {Disposable}
 */
export default class WatchlistGateway extends Disposable {
	#clientId;
	#environment;

	#webSocketProtocol;
	#webSocketHost;

	#webSocket;
	#webSocketStatus;
	#rejectWebSocketConnection;
	#scheduler;

	#jwtProvider;

	#started;
	#startPromise;

	#authorizationEvent;

	#watchlistsReadEndpoint;
	#watchlistReadEndpoint;
	#watchlistCreateEndpoint;
	#watchlistEditEndpoint;
	#watchlistDeleteEndpoint;
	#symbolAddEndpoint;
	#symbolDeleteEndpoint;
	#symbolQueryEndpoint;
	#preferencesEditEndpoint;
	#metadataReadEndpoint;

	constructor(protocol, host, port, environment, webSocketProtocol, webSocketHost) {
		super();

		this.#clientId = uuid();
		this.#environment = environment;

		this.#webSocketProtocol = webSocketProtocol || null;
		this.#webSocketHost = webSocketHost || null;

		this.#webSocket = null;
		this.#webSocketStatus = WEBSOCKET_STATE_IDLE;
		this.#rejectWebSocketConnection = null;
		this.#scheduler = new Scheduler();

		this.#jwtProvider = null;

		this.#started = false;
		this.#startPromise = null;

		this.#authorizationEvent = new Event(this);

		const requestInterceptor = RequestInterceptor.fromDelegate(async (options, endpoint) => {
			try {
				const token = await this.#jwtProvider.getToken();

				options.headers = options.headers || {};
				options.headers.Authorization = `Bearer ${token}`;

				return options;
			} catch {
				throw FailureReason.forRequest({ endpoint: endpoint })
					.addItem(FailureType.REQUEST_IDENTITY_FAILURE)
					.format();
			}
		});

		const responseInterceptor = ResponseInterceptor.fromDelegate((response, ignored) => {
			const data = response.data;

			try {
				if (is.object(data) && data.hasOwnProperty('authorization')) {
					const authorization = data.authorization;

					this.#authorizationEvent.fire(authorization);

					delete data.authorization;
				}
			} catch {
				// Observer errors must not prevent the response from being returned.
			}

			return data;
		});

		const errorInterceptor = ErrorInterceptor.fromDelegate(async (error, endpoint) => {
			try {
				return await ErrorInterceptor.GENERAL.process(error, endpoint);
			} catch (failure) {
				try {
					if (is.array(failure)) {
						const item = failure.find((i) => i.value && i.value.code === 'ENTITLEMENTS_FAILED') || null;

						if (item !== null && item.value && item.value.data) {
							this.#authorizationEvent.fire(item.value.data);
						}
					}
				} catch {
					// Observer errors must not replace the service failure.
				}

				throw failure;
			}
		});

		const protocolType = Enum.fromCode(ProtocolType, protocol.toUpperCase());

		this.#watchlistsReadEndpoint = EndpointBuilder.for('read-watchlists', 'read your watchlists')
			.withVerb(VerbType.GET)
			.withProtocol(protocolType)
			.withHost(host)
			.withPort(port)
			.withPathBuilder((pb) =>
				pb.withLiteralParameter('version', 'v1')
					.withLiteralParameter('watchlists', 'watchlists')
			)
			.withQueryBuilder((qb) =>
				qb.withVariableParameter('meta', 'meta', 'meta', true, (value) => is.boolean(value) && value ? 'true' : 'false')
			)
			.withRequestInterceptor(requestInterceptor)
			.withResponseInterceptor(responseInterceptor)
			.withErrorInterceptor(errorInterceptor)
			.endpoint;

		this.#watchlistReadEndpoint = EndpointBuilder.for('read-watchlista', 'read a watchlist')
			.withVerb(VerbType.GET)
			.withProtocol(protocolType)
			.withHost(host)
			.withPort(port)
			.withPathBuilder((pb) =>
				pb.withLiteralParameter('version', 'v1')
					.withLiteralParameter('watchlists', 'watchlists')
					.withVariableParameter('watchlist', 'watchlist', 'watchlistId', false)
			)
			.withQueryBuilder((qb) =>
				qb.withVariableParameter('meta', 'meta', 'meta', true, (value) => is.boolean(value) && value ? 'true' : 'false')
			)
			.withRequestInterceptor(requestInterceptor)
			.withResponseInterceptor(responseInterceptor)
			.withErrorInterceptor(errorInterceptor)
			.endpoint;

		this.#watchlistCreateEndpoint = EndpointBuilder.for('create-watchlist', 'create new watchlist')
			.withVerb(VerbType.POST)
			.withProtocol(protocolType)
			.withHost(host)
			.withPort(port)
			.withPathBuilder((pb) =>
				pb.withLiteralParameter('version', 'v1')
					.withLiteralParameter('watchlists', 'watchlists')
			)
			.withBody('watchlist')
			.withHeadersBuilder((hb) => {
				hb.withLiteralParameter('X-Barchart-Client-ID', 'X-Barchart-Client-ID', this.#clientId);
			})
			.withRequestInterceptor(requestInterceptor)
			.withResponseInterceptor(responseInterceptor)
			.withErrorInterceptor(errorInterceptor)
			.endpoint;

		this.#watchlistEditEndpoint = EndpointBuilder.for('edit-watchlist', 'edit your watchlist')
			.withVerb(VerbType.PUT)
			.withProtocol(protocolType)
			.withHost(host)
			.withPort(port)
			.withPathBuilder((pb) =>
				pb.withLiteralParameter('version', 'v1')
					.withLiteralParameter('watchlists', 'watchlists')
					.withVariableParameter('watchlist', 'watchlist', 'watchlistId', false)
			)
			.withBodyBuilder((bb) => {
				bb.withDelegateParameter('Description', 'body', (b) => b.watchlist);
			})
			.withHeadersBuilder((hb) => {
				hb.withLiteralParameter('X-Barchart-Client-ID', 'X-Barchart-Client-ID', this.#clientId);
			})
			.withRequestInterceptor(requestInterceptor)
			.withResponseInterceptor(responseInterceptor)
			.withErrorInterceptor(errorInterceptor)
			.endpoint;

		this.#watchlistDeleteEndpoint = EndpointBuilder.for('delete-watchlist', 'delete your watchlist')
			.withVerb(VerbType.DELETE)
			.withProtocol(protocolType)
			.withHost(host)
			.withPort(port)
			.withPathBuilder((pb) =>
				pb.withLiteralParameter('version', 'v1')
					.withLiteralParameter('watchlists', 'watchlists')
					.withVariableParameter('watchlist', 'watchlist', 'watchlist', false)
			)
			.withHeadersBuilder((hb) => {
				hb.withLiteralParameter('X-Barchart-Client-ID', 'X-Barchart-Client-ID', this.#clientId);
			})
			.withRequestInterceptor(requestInterceptor)
			.withResponseInterceptor(responseInterceptor)
			.withErrorInterceptor(errorInterceptor)
			.endpoint;

		this.#symbolAddEndpoint = EndpointBuilder.for('add-symbol', 'add new symbol')
			.withVerb(VerbType.PUT)
			.withProtocol(protocolType)
			.withHost(host)
			.withPort(port)
			.withPathBuilder((pb) =>
				pb.withLiteralParameter('version', 'v1')
					.withLiteralParameter('watchlists', 'watchlists')
					.withVariableParameter('watchlist', 'watchlist', 'watchlist', false)
					.withLiteralParameter('symbols', 'symbols')
			)
			.withBodyBuilder((bb) => {
				bb.withDelegateParameter('Description', 'body', (b) => {
					const payload = { entry: b.entry };

					if (is.number(b.index)) {
						payload.index = b.index;
					}

					return payload;
				});
			})
			.withHeadersBuilder((hb) => {
				hb.withLiteralParameter('X-Barchart-Client-ID', 'X-Barchart-Client-ID', this.#clientId);
			})
			.withRequestInterceptor(requestInterceptor)
			.withResponseInterceptor(responseInterceptor)
			.withErrorInterceptor(errorInterceptor)
			.endpoint;

		this.#symbolDeleteEndpoint = EndpointBuilder.for('delete-symbol', 'delete your symbol')
			.withVerb(VerbType.DELETE)
			.withProtocol(protocolType)
			.withHost(host)
			.withPort(port)
			.withPathBuilder((pb) =>
				pb.withLiteralParameter('version', 'v1')
					.withLiteralParameter('watchlists', 'watchlists')
					.withVariableParameter('watchlist', 'watchlist', 'watchlist', false)
					.withLiteralParameter('symbols', 'symbols')
					.withVariableParameter('symbol', 'symbol', 'symbol', false, encodeURIComponent)
			)
			.withHeadersBuilder((hb) => {
				hb.withLiteralParameter('X-Barchart-Client-ID', 'X-Barchart-Client-ID', this.#clientId);
			})
			.withRequestInterceptor(requestInterceptor)
			.withResponseInterceptor(responseInterceptor)
			.withErrorInterceptor(errorInterceptor)
			.endpoint;

		this.#symbolQueryEndpoint = EndpointBuilder.for('query-watchlists-for-symbol', 'query your watchlists')
			.withVerb(VerbType.GET)
			.withProtocol(protocolType)
			.withHost(host)
			.withPort(port)
			.withPathBuilder((pb) =>
				pb.withLiteralParameter('version', 'v1')
					.withLiteralParameter('symbols', 'symbols')
					.withVariableParameter('symbol', 'symbol', 'symbol', false, encodeURIComponent)
			)
			.withRequestInterceptor(requestInterceptor)
			.withResponseInterceptor(responseInterceptor)
			.withErrorInterceptor(errorInterceptor)
			.endpoint;

		this.#preferencesEditEndpoint = EndpointBuilder.for('edit-preferences', 'edit preferences')
			.withVerb(VerbType.PUT)
			.withProtocol(protocolType)
			.withHost(host)
			.withPort(port)
			.withPathBuilder((pb) =>
				pb.withLiteralParameter('version', 'v1')
					.withLiteralParameter('watchlists', 'watchlists')
					.withVariableParameter('watchlist', 'watchlist', 'watchlist', false)
					.withLiteralParameter('preferences', 'preferences')
			)
			.withBodyBuilder((bb) => {
				bb.withDelegateParameter('Description', 'body', (b) => b.preferences);
			})
			.withRequestInterceptor(requestInterceptor)
			.withResponseInterceptor(responseInterceptor)
			.withErrorInterceptor(errorInterceptor)
			.endpoint;

		this.#metadataReadEndpoint = EndpointBuilder.for('read-service-metadata', 'check version of watchlist service')
			.withVerb(VerbType.GET)
			.withProtocol(protocolType)
			.withHost(host)
			.withPort(port)
			.withPathBuilder((pb) =>
				pb.withLiteralParameter('version', 'v1')
					.withLiteralParameter('service', 'service')
			)
			.withRequestInterceptor(requestInterceptor)
			.withResponseInterceptor(responseInterceptor)
			.withErrorInterceptor(errorInterceptor)
			.endpoint;
	}

	/**
	 * A description of the environment (e.g. development, production, etc).
	 *
	 * @public
	 * @return {String}
	 */
	get environment() {
		return this.#environment;
	}

	/**
	 * Attempts to establish a connection to the backend. This function should be invoked
	 * immediately following instantiation. Once the resulting promise resolves, a
	 * connection has been established and other instance methods can be used.
	 *
	 * @public
	 * @async
	 * @param {JwtProvider} jwtProvider
	 * @returns {Promise<WatchlistGateway>}
	 */
	async connect(jwtProvider) {
		assert.argumentIsRequired(jwtProvider, 'jwtProvider', JwtProvider, 'JwtProvider');

		if (this.#startPromise === null) {
			this.#startPromise = (async () => {
				try {
					this.#started = true;
					this.#jwtProvider = jwtProvider;

					return this;
				} catch (error) {
					this.#started = false;
					this.#startPromise = null;
					this.#jwtProvider = null;

					throw error;
				}
			})();
		}

		return this.#startPromise;
	}

	/**
	 * Retrieves all watchlists for the current user.
	 *
	 * @public
	 * @async
	 * @param {Boolean=} meta - If true, only watchlist metadata will be returned (i.e. no "entries" will be included).
	 * @returns {Promise<Schema.Watchlist[]>}
	 */
	async readWatchlists(meta) {
		assert.argumentIsOptional(meta, 'meta', Boolean);

		this.#checkStart();

		const payload = { };

		if (meta) {
			payload.meta = true;
		}

		return Gateway.invoke(this.#watchlistsReadEndpoint, payload);
	}

	/**
	 * Retrieves a single watchlist for the current user. The resulting array will
	 * contain zero or one item(s).
	 *
	 * @public
	 * @async
	 * @param {String} id - The identifier of the watchlist to read.
	 * @param {Boolean=} meta - If true, only watchlist metadata will be returned (i.e. no "entries" will be included).
	 * @returns {Promise<Schema.Watchlist[]>}
	 */
	async readWatchlist(id, meta) {
		assert.argumentIsRequired(id, 'id', String);
		assert.argumentIsOptional(meta, 'meta', Boolean);

		this.#checkStart();

		const payload = { };

		payload.watchlistId = id;

		if (meta) {
			payload.meta = true;
		}

		return Gateway.invoke(this.#watchlistReadEndpoint, payload);
	}

	/**
	 * Subscribes to changes in the current user's watchlists. Only one subscription
	 * is supported at a time. If the initial connection fails, call this method again.
	 * After an established connection disconnects, the SDK retries indefinitely
	 * with exponential backoff, up to a one-minute delay between attempts.
	 * Subscriptions require WebSocket support in a browser.
	 *
	 * @public
	 * @async
	 * @param {Callbacks.SubscriptionMessageCallback} messageCallback - Invoked when a watchlist is added, changed, or removed.
	 * @param {Callbacks.SubscriptionStatusCallback} statusCallback - Invoked when the state of the subscription changes.
	 * @param {Boolean=} echo - If true, changes made by this instance will cause the ```messageCallback``` to be invoked.
	 * @returns {Promise} Resolves when the WebSocket opens. Rejects if the initial connection fails.
	 */
	async subscribeWatchlists(messageCallback, statusCallback, echo) {
		if (!window.WebSocket) {
			throw 'Unable to subscribe to watchlist. WebSockets are not supported.';
		}

		if (!(this.#webSocketStatus === WEBSOCKET_STATE_IDLE)) {
			throw 'Unable to subscribe to watchlist. Subscription already exists.';
		}

		this.#checkStart();

		assert.argumentIsRequired(messageCallback, 'messageCallback', Function);
		assert.argumentIsRequired(statusCallback, 'statusCallback', Function);

		this.#webSocketStatus = WEBSOCKET_STATE_DISCONNECTED;

		const changeStatus = (status) => {
			if (this.disposed) {
				return;
			}

			try {
				statusCallback(this.#webSocketStatus = status);
			} catch (e) {
				console.error('WebSocket status callback for watchlist threw an error', e);
			}
		};

		const connect = () => {
			return promise.build(async (resolve, reject) => {
				this.#rejectWebSocketConnection = reject;

				try {
					changeStatus(WEBSOCKET_STATE_CONNECTING);
					this.#checkStart();

					const token = await this.#jwtProvider.getToken();
					this.#checkStart();

					let opened = false;

					this.#webSocket = new WebSocket(`${this.#webSocketProtocol}://${this.#webSocketHost}/v1/?token=${token}`);

					this.#webSocket.onopen = () => {
						opened = true;

						this.#rejectWebSocketConnection = null;

						changeStatus(WEBSOCKET_STATE_CONNECTED);

						resolve();
					};

					this.#webSocket.onclose = () => {
						if (!opened) {
							this.#rejectWebSocketConnection = null;
							reject(new Error('Watchlist WebSocket closed before opening.'));

							return;
						}

						scheduleReconnect();
					};

					this.#webSocket.onmessage = (event) => {
						const data = JSON.parse(event.data);

						let publish = true;

						if (data.action === 'PING') {
							publish = false;

							this.#webSocket.send(JSON.stringify({ action: 'PONG', response: '' }));
						}

						if (publish && (data.clientId !== this.#clientId || (is.boolean(echo) && echo))) {
							messageCallback(data);
						}
					};
				} catch (error) {
					this.#rejectWebSocketConnection = null;
					reject(error);
				}
			});
		};

		const scheduleReconnect = () => {
			if (this.disposed) {
				return;
			}

			changeStatus(WEBSOCKET_STATE_DISCONNECTED);

			if (this.disposed) {
				return;
			}

			this.#scheduler.backoff(() => connect(), WEBSOCKET_RECONNECT_DELAY, 'Reconnect watchlist subscription', undefined, () => changeStatus(WEBSOCKET_STATE_DISCONNECTED), undefined, WEBSOCKET_RECONNECT_MAXIMUM_DELAY)
				.catch((error) => {
					if (!this.disposed) {
						console.error('Unable to reconnect to watchlist.', error);
					}
				});
		};

		try {
			await connect();
		} catch (error) {
			changeStatus(WEBSOCKET_STATE_IDLE);

			throw error;
		}
	}

	/**
	 * Saves a new watchlist.
	 *
	 * @public
	 * @async
	 * @param {Schema.Watchlist} watchlist - The watchlist to save.
	 * @returns {Promise<Schema.Watchlist>}
	 */
	async createWatchlist(watchlist) {
		assert.argumentIsRequired(watchlist, 'watchlist', Object);

		this.#checkStart();

		return Gateway.invoke(this.#watchlistCreateEndpoint, watchlist);
	}

	/**
	 * Saves an existing watchlist.
	 *
	 * @public
	 * @async
	 * @param {Schema.Watchlist} watchlist - The watchlist to save.
	 * @returns {Promise<Schema.Watchlist>}
	 */
	async editWatchlist(watchlist) {
		assert.argumentIsRequired(watchlist, 'watchlist', Object);
		assert.argumentIsRequired(watchlist.id, 'watchlist.id', String);

		this.#checkStart();

		const payload = { };

		payload.watchlistId = watchlist.id;
		payload.watchlist = watchlist;

		return Gateway.invoke(this.#watchlistEditEndpoint, payload);
	}

	/**
	 * Deletes an existing watchlist.
	 *
	 * @public
	 * @async
	 * @param {String} id - The identifier of the watchlist to delete.
	 * @returns {Promise<Object>}
	 */
	async deleteWatchlist(id) {
		assert.argumentIsRequired(id, 'id', String);

		this.#checkStart();

		const payload = { };

		payload.watchlist = id;

		return Gateway.invoke(this.#watchlistDeleteEndpoint, payload);
	}

	/**
	 * Updates the supplied preference fields on an existing watchlist.
	 *
	 * @public
	 * @async
	 * @param {String} id - The identifier of the watchlist to edit.
	 * @param {Schema.WatchlistPreferences} preferences - The preferences object to save.
	 * @returns {Promise<Schema.Watchlist>}
	 */
	async editPreferences(id, preferences) {
		assert.argumentIsRequired(id, 'id', String);
		assert.argumentIsRequired(preferences, 'preferences', Object);

		this.#checkStart();

		const payload = { };

		payload.watchlist = id;
		payload.preferences = preferences;

		return Gateway.invoke(this.#preferencesEditEndpoint, payload);
	}

	/**
	 * Adds a new entry (i.e. symbol) to an existing watchlist.
	 *
	 * @public
	 * @async
	 * @param {String} id - The identifier of the watchlist to edit.
	 * @param {Schema.WatchlistEntry} entry - The entry to add.
	 * @param {Number=} index - The index to insert the entry (if absent, the entry will be placed at the end of the list).
	 * @returns {Promise<Schema.Watchlist>}
	 */
	async addSymbol(id, entry, index) {
		assert.argumentIsRequired(id, 'id', String);
		assert.argumentIsRequired(entry, 'entry', Object);
		assert.argumentIsOptional(index, 'index', Number);

		this.#checkStart();

		const payload = { };

		payload.watchlist = id;
		payload.entry = entry;

		if (is.number(index)) {
			payload.index = index;
		}

		return Gateway.invoke(this.#symbolAddEndpoint, payload);
	}

	/**
	 * Deletes an existing entry (i.e. symbol) from an existing watchlist.
	 *
	 * @public
	 * @async
	 * @param {String} id - The identifier of the watchlist to edit.
	 * @param {String} symbol - The symbol to remove.
	 * @returns {Promise<Schema.Watchlist>}
	 */
	async deleteSymbol(id, symbol) {
		assert.argumentIsRequired(id, 'id', String);
		assert.argumentIsRequired(symbol, 'symbol', String);

		this.#checkStart();

		const payload = { };

		payload.watchlist = id;
		payload.symbol = symbol;

		return Gateway.invoke(this.#symbolDeleteEndpoint, payload);
	}

	/**
	 * Queries existing watchlists for a specific symbol.
	 *
	 * @public
	 * @async
	 * @param {String} symbol
	 * @returns {Promise<Schema.WatchlistSymbolQueryResult[]>}
	 */
	async querySymbol(symbol) {
		assert.argumentIsRequired(symbol, 'symbol', String);

		this.#checkStart();

		return Gateway.invoke(this.#symbolQueryEndpoint, { symbol });
	}

	/**
	 * Retrieves information regarding the remote service (e.g. version number, current user identifier, etc).
	 *
	 * @public
	 * @async
	 * @returns {Promise<Schema.WatchlistServiceMetadata>}
	 */
	async readServiceMetadata() {
		this.#checkStart();

		return Gateway.invoke(this.#metadataReadEndpoint);
	}

	/**
	 * Registers a callback which will be notified when an authorization event occurs.
	 *
	 * @public
	 * @param {Function} authorizationObserver
	 * @returns {Disposable}
	 */
	registerAuthorizationObserver(authorizationObserver) {
		assert.argumentIsRequired(authorizationObserver, 'authorizationObserver', Function);

		if (this.getIsDisposed()) {
			throw new Error('Unable to use gateway, the gateway has been disposed.');
		}

		const wrappedAuthorizationObserver = (result) => {
			try {
				authorizationObserver(result.request, result.response);
			} catch {
				// A failing observer must not interrupt other observers.
			}
		};

		return this.#authorizationEvent.register(wrappedAuthorizationObserver);
	}

	/**
	 * Creates and starts a new {@link WatchlistGateway} for use in the public test environment.
	 *
	 * @public
	 * @static
	 * @async
	 * @param {JwtProvider} jwtProvider
	 * @returns {Promise<WatchlistGateway>}
	 */
	static async forTest(jwtProvider) {
		assert.argumentIsRequired(jwtProvider, 'jwtProvider', JwtProvider, 'JwtProvider');

		return new WatchlistGateway(REST_API_SECURE_PROTOCOL, Configuration.testHost, REST_API_SECURE_PORT, 'test', WEBSOCKET_SECURE_PROTOCOL, Configuration.testHostForWebSocket).connect(jwtProvider);
	}

	/**
	 * Creates and starts a new {@link WatchlistGateway} for use in the private development environment.
	 *
	 * @public
	 * @static
	 * @async
	 * @param {JwtProvider} jwtProvider
	 * @returns {Promise<WatchlistGateway>}
	 */
	static async forDevelopment(jwtProvider) {
		assert.argumentIsRequired(jwtProvider, 'jwtProvider', JwtProvider, 'JwtProvider');

		return new WatchlistGateway(REST_API_SECURE_PROTOCOL, Configuration.developmentHost, REST_API_SECURE_PORT, 'development', WEBSOCKET_SECURE_PROTOCOL, Configuration.developmentHostForWebSocket).connect(jwtProvider);
	}

	/**
	 * Creates and starts a new {@link WatchlistGateway} for use in the private staging environment.
	 *
	 * @public
	 * @static
	 * @async
	 * @param {JwtProvider} jwtProvider
	 * @returns {Promise<WatchlistGateway>}
	 */
	static async forStaging(jwtProvider) {
		assert.argumentIsRequired(jwtProvider, 'jwtProvider', JwtProvider, 'JwtProvider');

		return new WatchlistGateway(REST_API_SECURE_PROTOCOL, Configuration.stagingHost, REST_API_SECURE_PORT, 'staging', WEBSOCKET_SECURE_PROTOCOL, Configuration.stagingHostForWebSocket).connect(jwtProvider);
	}

	/**
	 * Creates and starts a new {@link WatchlistGateway} for use in the private demo environment.
	 *
	 * @public
	 * @static
	 * @async
	 * @param {JwtProvider} jwtProvider
	 * @returns {Promise<WatchlistGateway>}
	 */
	static async forDemo(jwtProvider) {
		assert.argumentIsRequired(jwtProvider, 'jwtProvider', JwtProvider, 'JwtProvider');

		return new WatchlistGateway(REST_API_SECURE_PROTOCOL, Configuration.demoHost, REST_API_SECURE_PORT, 'demo', WEBSOCKET_SECURE_PROTOCOL, Configuration.demoHost).connect(jwtProvider);
	}

	/**
	 * Creates and starts a new {@link WatchlistGateway} for use in the private admin environment.
	 *
	 * @public
	 * @static
	 * @async
	 * @param {JwtProvider} jwtProvider
	 * @returns {Promise<WatchlistGateway>}
	 */
	static async forAdmin(jwtProvider) {
		assert.argumentIsRequired(jwtProvider, 'jwtProvider', JwtProvider, 'JwtProvider');

		return new WatchlistGateway(REST_API_SECURE_PROTOCOL, Configuration.adminHost, REST_API_SECURE_PORT, 'admin', WEBSOCKET_SECURE_PROTOCOL, Configuration.adminHostForWebSocket).connect(jwtProvider);
	}

	/**
	 * Creates and starts a new {@link WatchlistGateway} for use in the public production environment.
	 *
	 * @public
	 * @static
	 * @async
	 * @param {JwtProvider} jwtProvider
	 * @returns {Promise<WatchlistGateway>}
	 */
	static async forProduction(jwtProvider) {
		assert.argumentIsRequired(jwtProvider, 'jwtProvider', JwtProvider, 'JwtProvider');

		return new WatchlistGateway(REST_API_SECURE_PROTOCOL, Configuration.productionHost, REST_API_SECURE_PORT, 'production', WEBSOCKET_SECURE_PROTOCOL, Configuration.productionHostForWebSocket).connect(jwtProvider);
	}

	_onDispose() {
		this.#scheduler.dispose();

		if (this.#rejectWebSocketConnection !== null) {
			this.#rejectWebSocketConnection(new Error('Unable to use gateway, the gateway has been disposed.'));
			this.#rejectWebSocketConnection = null;
		}

		if (this.#webSocket !== null) {
			this.#webSocket.onopen = null;
			this.#webSocket.onclose = null;
			this.#webSocket.onmessage = null;
			this.#webSocket.close();
			this.#webSocket = null;
		}

		this.#authorizationEvent.clear();
		this.#authorizationEvent = null;
	}

	toString() {
		return '[WatchlistGateway]';
	}

	#checkStart() {
		if (this.getIsDisposed()) {
			throw new Error('Unable to use gateway, the gateway has been disposed.');
		}

		if (!this.#started) {
			throw new Error('Unable to use gateway, the gateway has not started.');
		}
	}
}
