import { VueLoaderPlugin } from 'vue-loader';

export default {
	mode: 'development',
	entry: [
		'./example/browser/src/main.js'
	],
	output: {
		path: import.meta.dirname,
		filename: 'bundle.js'
	},
	devServer: {
		static: {
			directory: import.meta.dirname
		},
		open: true
	},
	watchOptions: {
		poll: true
	},
	module: {
		rules: [
			{
				test: /\.vue$/,
				use: 'vue-loader'
			},
			{
				test: /\.css$/,
				use: [
					{ loader: 'style-loader', options: { esModule: true } },
					{ loader: 'css-loader', options: { esModule: true } }
				]
			}
		]
	},
	ignoreWarnings: [{
		module: /\.vue$/,
		message: /export 'default' \(imported as 'style\d+'\) was not found/
	}],
	plugins: [
		new VueLoaderPlugin()
	]
};
