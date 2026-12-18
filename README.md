<p align="center"><a href="https://github.com/rahulwaskale99"><img src="https://raw.githubusercontent.com/rahulwaskale99/rahulwaskale99/main/gallery/signature.svg" width="145" alt="waskel_ji"></a><br><sub>flowtape &nbsp; · &nbsp; <a href="https://rahulwaskale99.github.io/stressframe/?guide=flowtape">Quick start &amp; optional AI help</a></sub></p>

<div align="center">
  <img src="public/mark.svg" width="50" alt="">
  <h1>FlowTape</h1>
  <strong>Turn a browser network recording into a working mock API.</strong>
  <p>Scrub the waterfall, change a response, then run one Node.js file.</p>
  <p><a href="https://rahulwaskale99.github.io/flowtape/"><b>Try the live studio ↗</b></a> · <a href="https://rahulwaskale99.github.io/flowtape/flowtape.html">Offline HTML</a> · <a href="#cli">CLI</a> · <a href="https://github.com/rahulwaskale99">waskel_ji</a></p>
  <a href="https://rahulwaskale99.github.io/flowtape/"><img src="media/demo.gif" width="940" alt="A payment request changes from a gateway failure to a rate limit and then a success in FlowTape."></a>
</div>

## Reproduce a flaky checkout

The first payment fails. The retry works. Can your checkout handle both responses without charging twice? Use the built-in **Checkout flow** to try that client-side scenario before you have a staging backend.

1. [Open the studio](https://rahulwaskale99.github.io/flowtape/) and choose **Export mock → Download flowtape.mjs**.
2. Open the download folder in a terminal with Node.js 20+ and run the commands below. The first checks the entire sequence on a temporary port with delays skipped. The second starts the mock with delays enabled.

```sh
node flowtape.mjs --check
node flowtape.mjs
```

3. In another terminal, send the same request twice.

```sh
curl -i -X POST http://127.0.0.1:4747/api/payments
curl -i -X POST http://127.0.0.1:4747/api/payments
```

Expect a **502** after 684 ms and then a **200** after 535 ms, plus local overhead. Restart the server to rewind. Try the **Rate limit** preset in the inspector and export again to test a different failure.

## Bring your own HAR

Open your browser's developer tools, record your app in the Network panel, then export a HAR file. Drop it onto FlowTape or choose **Import HAR**. Use a sanitized recording from an app you have permission to test.

| In the studio | What happens |
| --- | --- |
| Play, scrub, loop or change speed | Explore concurrent requests. The waveform illustrates activity and overlaps. Each waterfall bar shows the actual start and duration. Playback makes no API calls. |
| Search with `/` or filter errors | Isolate an endpoint, HTTP method, status or edited fixture. |
| Select a request | Edit status, latency and JSON. Compare with the original synthetic fixture or exclude a row. |
| Export mock | Get a single dependency-free Node.js server or an OpenAPI 3.1 document with response examples. |
| Save the [offline app](https://rahulwaskale99.github.io/flowtape/flowtape.html) | Use **Save page as** on the linked HTML or choose **Offline app** in the studio footer. Open the file locally with no build step. |

[Desktop screenshot](media/studio.png) · [Phone screenshot](media/mobile.png) · [Animated demo](media/demo.gif)

## CLI

With Node.js 24, the CLI runs directly from the repository. No npm install is needed for the CLI.

```sh
git clone https://github.com/rahulwaskale99/flowtape.git
cd flowtape
node cli.mjs recording.har mock.mjs
node mock.mjs --check
node cli.mjs recording.har openapi.json --openapi
```

Add `--all` to include non-API HTTP requests. The CLI refuses to overwrite an existing file. The browser and CLI use the [same conversion code](src/engine.ts).

## Matching and limits

- The generated server binds to `127.0.0.1` and uses port 4747 by default. Set `PORT` to change it. Local browser clients can use a localhost or 127.0.0.1 origin. Missing routes return 404. The server never forwards a request to its recorded host.
- Matching uses method and exact exported path. Repeated calls share a cursor per route and keep returning the last result after the sequence ends. Query strings, headers and request bodies do not affect matching. Additional origins use `/origin-N` prefixes. Review path aliases before pointing a client at the mock.
- The input limit is 32 MiB. The converter keeps up to 1,500 requests or about six million characters of fixture data, caps delays at 60 seconds and uses 502 for missing HTTP responses. It supports GET, HEAD, POST, PUT, PATCH and DELETE. OPTIONS is handled as a CORS preflight.
- FlowTape simulates JSON responses. It does not reproduce authentication, database state, WebSockets or streaming. Non-JSON or missing bodies become `{}`. The OpenAPI document describes observed responses only.

## Privacy

The studio parses files locally. It drops recorded hosts, request bodies, cookies, headers and query strings. It replaces JSON values with synthetic examples, shortens arrays and aliases many identifier-like path segments. **Names in paths and JSON keys may still be sensitive.** Review the route list and your edits before distributing an export. Do not commit a raw HAR. Reloading clears the studio session.

## Development

```sh
npm ci
npm run dev
npm test
npm run build
npm run test:ui
```

Use Node.js 24 for development and Chrome for browser tests. The test suite covers conversion, privacy, routing, timed retries, downloads, invalid JSON and mobile editing. The build produces a static site and a portable single-file studio.

Created by [Rahul Waskale · waskel_ji](https://github.com/rahulwaskale99). [MIT license](LICENSE). Built with React, TypeScript, Vite, Lucide, Inter and JetBrains Mono. Bundled runtime notices are included in the build's `licenses` directory.
