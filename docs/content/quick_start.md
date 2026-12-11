## Setup

As a consumer of the Barchart Watchlist Service, you have two options:

1. Connect and communicate with the backend _by embedding this SDK into your software_, or
2. Connect and communicate with the backend _by direct interaction with the REST API_.

**If you use the SDK in Node.js**, use Node.js 24 or later. Install the SDK with Yarn.

```shell
yarn add @barchart/watchlist-client-js
```

**If you'd prefer to use the REST API directly**, please finish reviewing this page, then refer to the [API Reference](/content/api_reference) section.

## Environments

Two instances of the Barchart Watchlist Service are always running:

#### Test

The _test_ environment can be used for integration and evaluation purposes. It can be accessed at ```watchlist-test.aws.barchart.com``` and has two significant limitations:

* data saved in the _test_ environment is purged nightly, and
* data saved in the _test_ environment can be accessed by anyone.

#### Production

The _production_ environment does not permit anonymous connections. **Contact Barchart at solutions@barchart.com or (866) 333-7587 for assistance configuring your account.**

## Authorization

[JSON Web Tokens](https://en.wikipedia.org/wiki/JSON_Web_Token) — called JWT — are used for authorization. Each request made to the backend must include a token. Generating these tokens is surprisingly easy — refer to the [Key Concepts: Security](/content/concepts/security) section for details.

In the _test_ environment, token generation uses these parameters:

* Tokens are signed with the ```HMAC-SHA256``` (aka ```HS256```) algorithm
* Tokens are signed with the following secret: ```"public-knowledge-1234567890"```

The _test_ environment is intended for evaluation and testing purposes. Since the signing secret has been publicized (see above), there can be no expectation of privacy. Consequently, no sensitive information should be saved in the _test_ environment.

The _production_ environment is secure. You will generate a [public/private key pair](https://en.wikipedia.org/wiki/Public-key_cryptography) and provide the public key to Barchart. As long as you maintain control over your private key, your data will be protected.

Regardless of environment, the token payload must include two claims:

* ```userId``` is the unique identifier of the current user
* ```contextId``` is a unique identifier for your organization (use ```"barchart"``` in the _test_ environment).

## Connecting

#### Using the SDK

Before you can do anything meaningful with the SDK, you must obtain an instance of the [```WatchlistGateway```](/content/sdk/lib-gateway?id=watchlistgateway) class. Use one of the static factory functions and provide a strategy for generating JSON Web Tokens, as follows:

```js
import WatchlistGateway from '@barchart/watchlist-client-js/lib/gateway/WatchlistGateway';
import JwtProvider from '@barchart/watchlist-client-js/lib/security/JwtProvider';

const myUserId = 'me';
const myContextId = 'barchart';

const watchlistGateway = await WatchlistGateway.forTest(JwtProvider.forTest(myUserId, myContextId));
```

#### Using the API

If you choose to work directly with the REST interface, you won't need to perform an explicit "connect" action. Each HTTP request is independently authorized by the backend. You simply need to include a JWT in the _Authorization_ header of each request.

## Constructing a Watchlist

First, we must construct an object which conforms to the [```Watchlist```](/content/sdk/lib-data?id=schemawatchlist) schema. Here is a simple example:

```json
{
	"name": "Notable Tech Stocks",
	"entries": [
		{
			"symbol": "TSLA"
		},
		{
			"symbol": "AAPL"
		}
	]
}
```

## Saving a Watchlist

Once you've constructed a ```Watchlist``` object, you need to save it. The backend will assign ```id```, ```user```, and ```context``` property values and return the _completed_ ```Watchlist``` object to you.

#### Using the SDK

```js
const watchlist = {
	name: 'Notable Tech Stocks',
	entries: [
		{ symbol: 'TSLA' },
		{ symbol: 'AAPL' }
	]
};

const created = await watchlistGateway.createWatchlist(watchlist);

console.log(`Watchlist created with identifier [ ${created.id} ]`);
```

#### Using the API

```shell
curl 'https://watchlist-test.aws.barchart.com/v1/watchlists' \
  -X 'POST' \
  -H 'Accept: application/json' \
  -H 'Authorization: Bearer eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJjb250ZXh0SWQiOiJiYXJjaGFydCIsInVzZXJJZCI6Im1lIiwianRpIjoiOThjMjdjNmMtN2RlNS00MTQ4LTg4ZDgtNzgxN2M5M2E1OGE4IiwiaWF0IjoxNTk0MDcwNzgyLCJleHAiOjE1OTQwNzQzODJ9.Pm8O_SG-KBqj_BibPdKIwTIj4zmbIJ9v5MqJbqdgBfw' \
  -H 'Content-Type: application/json;charset=UTF-8' \
  --data-binary '{"name":"Notable Tech Stocks","entries":[{"symbol":"TSLA"},{"symbol":"AAPL"}]}'
```

#### Example Output

The result will be a complete ```Watchlist``` object, similar to the example below. Obviously, the ```id``` value will differ for each watchlist created. We'll use this ```id``` value in subsequent examples.

```json
{
	"id":"425803d2-a98a-4ee3-95b8-08071510ed0b",
	"name":"Notable Tech Stocks",
	"user":"me",
	"context":"BARCHART",
	"entries":[
		{
			"symbol":"TSLA"
		},
		{
			"symbol":"AAPL"
		}
	],
	"system":{
		"sequence":1,
		"timestamp":1594144716779
	}
}
```

## Retrieving Watchlists

You can retrieve all watchlists (for the current user), as follows:

#### Using the SDK

```js
const watchlists = await watchlistGateway.readWatchlists();

console.log(`You have [ ${watchlists.length} ] watchlist(s)`);
```

#### Using the API

```shell
curl 'https://watchlist-test.aws.barchart.com/v1/watchlists' \
  -X 'GET' \
  -H 'Accept: application/json' \
  -H 'Authorization: Bearer eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJjb250ZXh0SWQiOiJiYXJjaGFydCIsInVzZXJJZCI6Im1lIiwianRpIjoiOThjMjdjNmMtN2RlNS00MTQ4LTg4ZDgtNzgxN2M5M2E1OGE4IiwiaWF0IjoxNTk0MDcwNzgyLCJleHAiOjE1OTQwNzQzODJ9.Pm8O_SG-KBqj_BibPdKIwTIj4zmbIJ9v5MqJbqdgBfw'
```

## Adding a Symbol

After a ```Watchlist``` has been saved, additional symbols can be added. Each symbol is wrapped in a [```WatchlistEntry```](/content/sdk/lib-data?id=schemawatchlistentry) object. Here is the simplest example:

```json
{
	"symbol": "CSCO"
}
```

You can add additional, ad hoc properties to any ```WatchlistEntry``` object. However, only ```String```, ```Number```, or ```Boolean``` values are permitted.

#### Using the SDK

```js
const entry = {
	symbol: 'CSCO'
};

const updated = await watchlistGateway.addSymbol(watchlist.id, entry);

console.log(`Watchlist [ ${updated.id} ] now has [ ${updated.entries.length} ] entries`);
```

#### Using the API

```shell
curl 'https://watchlist-test.aws.barchart.com/v1/watchlists/425803d2-a98a-4ee3-95b8-08071510ed0b/symbols' \
  -X 'PUT' \
  -H 'Accept: application/json' \
  -H 'Authorization: Bearer eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJjb250ZXh0SWQiOiJiYXJjaGFydCIsInVzZXJJZCI6Im1lIiwianRpIjoiOThjMjdjNmMtN2RlNS00MTQ4LTg4ZDgtNzgxN2M5M2E1OGE4IiwiaWF0IjoxNTk0MDcwNzgyLCJleHAiOjE1OTQwNzQzODJ9.Pm8O_SG-KBqj_BibPdKIwTIj4zmbIJ9v5MqJbqdgBfw' \
  -H 'Content-Type: application/json;charset=UTF-8' \
  --data-binary '{"index":0,"entry":{"symbol":"CSCO"}}'
```

## Removing a Symbol

After a ```Watchlist``` has been saved, you can remove symbols.

#### Using the SDK

```js
const symbol = 'CSCO';

const updated = await watchlistGateway.deleteSymbol(watchlist.id, symbol);

console.log(`Watchlist [ ${updated.id} ] now has [ ${updated.entries.length} ] entries`);
```

#### Using the API

```shell
curl 'https://watchlist-test.aws.barchart.com/v1/watchlists/425803d2-a98a-4ee3-95b8-08071510ed0b/symbols/CSCO' \
  -X 'DELETE' \
  -H 'Accept: application/json' \
  -H 'Authorization: Bearer eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJjb250ZXh0SWQiOiJiYXJjaGFydCIsInVzZXJJZCI6Im1lIiwianRpIjoiOThjMjdjNmMtN2RlNS00MTQ4LTg4ZDgtNzgxN2M5M2E1OGE4IiwiaWF0IjoxNTk0MDcwNzgyLCJleHAiOjE1OTQwNzQzODJ9.Pm8O_SG-KBqj_BibPdKIwTIj4zmbIJ9v5MqJbqdgBfw' \
  -H 'Content-Type: application/json;charset=UTF-8'
```

## Deleting a Watchlist

If desired, a watchlist can be _permanently_ deleted.

#### Using the SDK

```js
await watchlistGateway.deleteWatchlist(watchlist.id);

console.log(`Watchlist [ ${watchlist.id} ] was deleted.`);
```

#### Using the API

```shell
curl 'https://watchlist-test.aws.barchart.com/v1/watchlists/425803d2-a98a-4ee3-95b8-08071510ed0b' \
  -X 'DELETE' \
  -H 'Accept: application/json' \
  -H 'Authorization: Bearer eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJjb250ZXh0SWQiOiJiYXJjaGFydCIsInVzZXJJZCI6Im1lIiwianRpIjoiOThjMjdjNmMtN2RlNS00MTQ4LTg4ZDgtNzgxN2M5M2E1OGE4IiwiaWF0IjoxNTk0MDcwNzgyLCJleHAiOjE1OTQwNzQzODJ9.Pm8O_SG-KBqj_BibPdKIwTIj4zmbIJ9v5MqJbqdgBfw'
```

## Sample Applications

Two sample applications were built with the SDK. Reviewing them may provide some insight into SDK features and usage.

### Web Application

A single-page HTML application connects to the _test_ environment. It allows you to invoke watchlist operations (e.g. create a watchlist, add a symbol, etc).

From the repository root, install dependencies and start the example.

```shell
yarn install
yarn dev
```

To open `example/browser/index.html` directly, run `yarn build` first.

### Node.js

A simple Node.js script connects to the _test_ environment, retrieves a list of watchlists, and creates a new watchlist. Run the script from a command prompt, as follows:

```shell
yarn install
node ./example/node/example.js {user_id}
```

