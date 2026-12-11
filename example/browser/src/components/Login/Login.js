import WatchlistGateway from '../../../../../lib/gateway/WatchlistGateway.js';
import JwtProvider from '../../../../../lib/security/JwtProvider.js';

export default {
	name: 'Login',

	beforeMount() {
		this.contexts = [
			'BARCHART',
			'CUSTOM'
		];

		this.contextType = this.contexts[0];
		this.userId = '00000000';
	},

	data: function() {
		return {
			contextId: null,
			contextType: null,
			userId: null
		};
	},

	methods: {
		async connect() {
			let contextId;

			if (this.contextType === 'CUSTOM') {
				contextId = this.contextId;
			} else {
				contextId = this.contextType;
			}

			if (!contextId || !this.userId) {
				return;
			}

			const gateway = await WatchlistGateway.forTest(JwtProvider.forTest(this.userId, contextId));

			gateway.registerAuthorizationObserver((request, response) => {
				console.log('Authorization triggered', JSON.stringify({ request, response }, null, 2));
			});

			this.$store.mutate.setGateway(gateway);
			this.$store.mutate.setAuthorized(true);
		}
	}
};

