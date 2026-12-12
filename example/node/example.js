import WatchlistGateway from '../../lib/gateway/WatchlistGateway.js';
import JwtProvider from '../../lib/security/JwtProvider.js';

console.info(`Example: Node.js example script started.`);

let watchlistGateway = null;

process.on('SIGINT', () => {
	console.info('Example: Processing SIGINT');

	if (watchlistGateway !== null) {
		watchlistGateway.dispose();
	}

	process.exit();
});

process.on('unhandledRejection', (error) => {
	console.error('Unhandled Promise Rejection', error);
	process.exitCode = 1;
});

process.on('uncaughtException', (error) => {
	console.error('Unhandled Error', error);
	process.exitCode = 1;
});

const userId = process.argv[2];
const contextId = 'barchart';

if (typeof(userId) !== 'string' || userId.length === 0) {
	console.error('A user identifier must be specified. Usage example: "node example.js user-123"');
	process.exit(1);
}

console.info(`Example: Initializing WatchlistGateway, connecting to test environment as [ ${userId} ] [ ${contextId} ].`);

async function main() {
	watchlistGateway = await WatchlistGateway.forTest(JwtProvider.forTest(userId, contextId));

	console.info(`Example: Retrieving watchlist(s) for [ ${userId} ] [ ${contextId} ].`);

	const watchlists = await watchlistGateway.readWatchlists();

	console.info(`Example: Retrieved [ ${watchlists.length} ] watchlist(s) for [ ${userId} ] [ ${contextId} ].`);
	console.debug(JSON.stringify(watchlists, null, 2));

	const watchlist = {
		name: 'Notable Tech Stocks',
		entries: [
			{ symbol: 'TSLA' },
			{ symbol: 'AAPL' }
		]
	};

	console.info(`Example: Creating new watchlist for [ ${userId} ] [ ${contextId} ].`);

	const created = await watchlistGateway.createWatchlist(watchlist);

	console.info(`Example: Created watchlist for [ ${userId} ] [ ${contextId} ] with identifier [ ${created.id} ].`);
	console.info(`Example: Reading single for [ ${userId} ] [ ${contextId} ] with identifier [ ${created.id} ].`);

	const found = await watchlistGateway.readWatchlist(created.id);

	console.info(`Example: Read single watchlist for [ ${userId} ] [ ${contextId} ] with identifier [ ${created.id} ].`);
	console.debug(JSON.stringify(found, null, 2));

	watchlistGateway.dispose();

	console.info('Example: Node.js example script completed normally.');
}

main();
