import webpack from 'webpack';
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
	plugins: [
		new VueLoaderPlugin(),
		new webpack.DefinePlugin({
			__VUE_OPTIONS_API__: true,
			__VUE_PROD_DEVTOOLS__: false,
			__VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false
		})
	]
};
