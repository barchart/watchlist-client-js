import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

import { fromIni } from '@aws-sdk/credential-providers';
import gulp from 'gulp';
import awspublish from 'gulp-awspublish';
import git from 'gulp-git';
import gitStatus from 'git-get-status';
import merge from 'merge-stream';
import prompt from 'gulp-prompt';
import rename from 'gulp-rename';
import replace from 'gulp-replace';
import gulpRunCommand from 'gulp-run-command';

const push = promisify(git.push);
const tag = promisify(git.tag);

const { default: run } = gulpRunCommand;

function getVersionFromPackage() {
	return JSON.parse(fs.readFileSync('./package.json', 'utf8')).version;
}

function getGitHubLink() {
	const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf8'));

	const link = pkg.bugs.url.replace(/\/issues.*/g, '');

	return `Project GitHub: ${link}`;
}

function getReleaseBranchRefspec() {
	const branch = execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim();

	if (!branch) {
		throw new Error('Release requires a checked-out branch. HEAD is detached.');
	}

	const ref = `refs/heads/${branch}`;

	return `${ref}:${ref}`;
}

gulp.task('ensure-release-branch', (cb) => {
	getReleaseBranchRefspec();

	cb();
});

gulp.task('ensure-clean-working-directory', (cb) => {
	gitStatus((err, status) => {
		if (err, !status.clean) {
			throw new Error('Unable to proceed, your working directory is not clean.');
		}

		cb();
	});
});

gulp.task('bump-choice', (cb) => {
	const processor = prompt.prompt({
		type: 'list',
		name: 'bump',
		message: 'What type of bump would you like to do?',
		choices: ['patch', 'minor', 'major'],
	}, (res) => {
		global.bump = res.bump;

		return cb();
	});

	return gulp.src(['./package.json']).pipe(processor);
});

gulp.task('bump-version', () => run(`yarn version --${global.bump || 'patch'} --no-git-tag-version`)());

gulp.task('embed-version', () => {
	const version = getVersionFromPackage();

	const meta = gulp.src(['./lib/index.js'])
		.pipe(replace(/(const version\s*=\s*')([0-9]+\.[0-9]+\.[0-9]+)(')/g, '$1' + version + '$3'))
		.pipe(gulp.dest('./lib/'));

	const coverpage = gulp.src(['./docs/_coverpage.md'])
		.pipe(replace(/[0-9]+\.[0-9]+\.[0-9]+/g, version))
		.pipe(gulp.dest('./docs/'));

	return merge(meta, coverpage);
});

gulp.task('build-example-bundle', run('yarn build'));

gulp.task('deploy-example', () => {
	const publisher = awspublish.create({
		region: 'us-east-1',
		params: {
			Bucket: 'barchart-examples'
		},
		credentials: fromIni({ profile: 'default' })
	});

	const headers = { 'Cache-Control': 'no-cache', 'x-amz-acl': 'public-read' };
	const options = { };

	return gulp.src(['./example/browser/index.html', './example/browser/bundle.js'], { encoding: false })
		.pipe(rename((path) => {
			path.dirname = 'watchlist-client-js';
		}))
		.pipe(publisher.publish(headers, options))
		.pipe(publisher.cache())
		.pipe(awspublish.reporter());
});

gulp.task('upload-documentation-site-to-S3', () => {
	let publisher = awspublish.create({
		region: 'us-east-1',
		params: {
			Bucket: 'docs.barchart.com'
		},
		credentials: fromIni({profile: 'default'})
	});

	let headers = {'Cache-Control': 'no-cache', 'x-amz-acl': 'public-read'};
	let options = {};

	return gulp.src(['./docs/**'], { encoding: false })
		.pipe(rename((filePath) => {
			filePath.dirname = path.join('watchlist', filePath.dirname);
		}))
		.pipe(publisher.publish(headers, options))
		.pipe(publisher.cache())
		.pipe(awspublish.reporter());
});

gulp.task('deploy-documentation', gulp.series('upload-documentation-site-to-S3'));

gulp.task('commit-changes', async () => {
	execFileSync('git', ['add', '--all'], { stdio: 'inherit' });
	execFileSync('git', ['commit', '-m', 'Release. Bump version number'], { stdio: 'inherit' });
});

gulp.task('push-changes', () => push('origin', getReleaseBranchRefspec(), { args: '--no-follow-tags' }));

gulp.task('create-tag', async () => {
	const branchRefspec = getReleaseBranchRefspec();
	const version = getVersionFromPackage();
	const tagRef = `refs/tags/${version}`;

	await push('origin', branchRefspec, { args: '--no-follow-tags' });
	await tag(version, 'Release ' + version);
	await push('origin', `${tagRef}:${tagRef}`, { args: '--no-follow-tags' });
});

gulp.task('print-github', (cb) => {
	console.info(getGitHubLink());

	cb();
});

gulp.task('release', gulp.series(
	'ensure-release-branch',
	'ensure-clean-working-directory',
	'bump-choice',
	'bump-version',
	'embed-version',
	'build-example-bundle',
	'commit-changes',
	'create-tag',
	'deploy-documentation',
	'print-github'
));

gulp.task('lint', run('yarn lint'));

gulp.task('default', gulp.series('lint'));
