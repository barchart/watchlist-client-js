import metadata from '../package.json' with { type: 'json' };

import WatchlistGateway from './gateway/WatchlistGateway.js';

const version = metadata.version;

export { WatchlistGateway, version };
