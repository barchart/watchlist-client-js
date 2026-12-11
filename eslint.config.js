export default [
	{
		ignores: [ 'docs/**', 'example/browser/bundle.js' ]
	},
	{
		rules: {
			'no-debugger': 'error',
			'no-duplicate-case': 'error'
		}
	},
	{
		files: [ 'lib/**/*.js', 'test/specs/**/*.mjs' ],
		rules: {
			'array-bracket-spacing': 'error',
			'arrow-parens': ['error', 'always'],
			'arrow-spacing': 'error',
			'camelcase': 'error',
			'comma-dangle': ['error', 'never'],
			'indent': ['error', 'tab', {
				'MemberExpression': 1,
				'VariableDeclarator': 1,
				'FunctionDeclaration': {
					'parameters': 1,
					'body': 1
				},
				'FunctionExpression': {
					'parameters': 1,
					'body': 1
				},
				'CallExpression': {
					'arguments': 1
				},
				'ArrayExpression': 1,
				'ObjectExpression': 1,
				'ImportDeclaration': 1
			}],
			'no-console': ['warn',
				{
					'allow': ['warn', 'error', 'info']
				}],
			'object-curly-spacing': ['error', 'always'],
			'padding-line-between-statements': ['error',
				{
					'blankLine': 'always', 'prev': '*', 'next': 'return'
				}],
			'prefer-const': 'error',
			'quotes': ['error', 'single'],
			'semi': ['error', 'always']
		}
	}
];
