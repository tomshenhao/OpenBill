# Task 012.5 · House Insurance UI freeze investigation

## Finding and reproduction status

The genuine-document freeze remains unconfirmed. On `localhost`, a fresh Chromium session on the running OpenBill development preview completed all six requested scenarios with fictional PDFs. It recorded no hydration errors, uncaught exceptions, browser console errors or upload-time main-thread tasks of 50 ms or more. Manual entry worked before uploads and after cancellation. The fixtures included a fragmented six-page schedule with 4,655 extracted items, an unsupported renewal and two successive uploads.

At the start of the investigation, PID 17628 was listening on port 3000 and was the Next.js development server for `C:\Tom\OpenBill`. It was bound on all interfaces, so the investigation used its loopback address. The browser received Task 012.4's seven diagnostic stages and HTTP 200 responses for the AMI analysis worker and the local PDF.js worker. Worker bootstrap chunks required revalidation and PDF.js was served with a zero cache age. The observed requests and stage sequence gave no evidence of a stale worker on that fresh session. After the changes, the same server returned the new worker lifecycle and page-progress events.

A separate failure reproduced the reported symptoms over the same server’s LAN address. The HTML and all 26 scripts returned HTTP 200, but the browser reported a failed `/_next/hmr` WebSocket handshake and the server logged an origin rejection. Manual entry stayed inactive before and after selecting the dense fictional PDF. The file picker retained one selected file, no worker started and there was no preview or visible error. The current LAN address was absent from the development allowlist. On `localhost`, the same PDF started one worker and reached review, and manual entry opened. This confirms a development-host initialisation failure for the tested LAN address. The original report did not identify the browser address, so this finding does not establish what happened after selection of the genuine PDF. The running server and its allowlist were left in place. See the project's [LAN development guide](./local-network.md) for the explicit host configuration and restart procedure if LAN development is needed.

The source review found a remaining UI-thread exposure. Task 012.4 moved reconstruction and interpretation to an AMI worker. It still loaded the PDF.js client on the page thread and collected and checked every text batch there, then structured-cloned the entire page-item array to the AMI worker. File bytes were read asynchronously and PDF.js performed text extraction in a worker, so that code path did not establish the cause of the reported freeze. The browser observations also gave no evidence of a repeating render, interaction overlay, repeated worker startup or unresolved promise on these fixtures.

## Exact changes

- The House Insurance page now sends a `File` handle to one cancellable analysis worker. PDF byte reads, PDF.js setup, page iteration, text collection, coordinate reconstruction, normalisation, classification, field extraction and validation all run in that worker or its PDF.js child worker. Raw page items stay in the worker. The page receives bounded schedule evidence and formats the review.
- The existing ten-second deadline now covers the entire off-thread job from the page. Cancellation, replacement, manual navigation and deadline expiry terminate the active worker. Worker startup and messaging failures produce the local extraction error. The shared PDF.js reader also watches for worker errors throughout page and text iteration. The active-upload guard prevents stale UI updates.
- The development preview records worker start, readiness, PDF.js startup, completed stages, completed page counts and worker stop, including cancellation and error category. Timings contain numerical counts and durations. They are cleared for the next upload and disabled in production. The AMI extraction rules, confirmation step and supported formats were unchanged.

## Browser performance and interactions

Single local Chromium measurements against the actual port-3000 server. Upload times include browser automation and UI display, so these are sample observations rather than latency targets.

| Fictional case | Task 012.4 | Task 012.5 | Upload-window tasks ≥50 ms |
| --- | ---: | ---: | --- |
| Small six-page AMI schedule, 76 items | 848 ms | 826 ms | 0 before and after |
| Dense fragmented six-page schedule, 4,655 items | 857 ms | 879 ms | 0 before and after |
| Unsupported renewal, 59 items | 212 ms | 327 ms | 0 before and after |

For the dense upload after the change, the worker took 122 ms to load the PDF, 57 ms to collect text, 6 ms to reconstruct layout, 19 ms to classify and 236 ms to extract fields. The recorded UI state update was under 1 ms. Clicking manual entry during an upload took 80 ms to show the form and recorded a cancelled worker. A subsequent upload reached review without reload.

Browser tests also exercise delaying and breaking the real worker bootstrap, clicking manual entry while the upload is pending, and retrying the same dense fixture after a visible error. The suite includes cancellation, deadline enforcement, worker teardown and replacement tests, with separate tests for exact evidence and the mandatory confirmation behaviour.

## Local verification

- `npm run check` passed lint, strict TypeScript, 403 unit tests and all data validators.
- `npm run build` passed. The export contained no development timing markers, Electricity Pricing Lab paths or private tariff data markers.
- `npm run test:e2e` passed all 140 desktop and mobile Chromium tests. Both profiles verified that the Pricing Lab, pilot endpoint and private tariff path return 404. The browser privacy checks and the real-worker interaction test passed in both profiles.

## Private local diagnostic procedure

1. Open the development preview on the same device as the browser using `http://localhost:3000/insurance/house/`. Use a fresh tab or DevTools **Disable cache** and reload. Check that manual entry opens before selecting a file, then switch back to **Upload policy PDF**.
2. Before selecting the genuine PDF, run this snippet in that tab's DevTools Console. It prints only fixed stage names, elapsed times, counts and safe error categories. It installs no network calls and saves nothing to disk.

```js
new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    if (entry.entryType === "longtask") {
      console.log("Main-thread long task", Math.round(entry.duration));
      continue;
    }
    const prefix = "OpenBill house PDF: ";
    if (!entry.name.startsWith(prefix)) continue;
    const { pageCount, textItemCount, operations, error } = entry.detail ?? {};
    console.log(entry.name.slice(prefix.length), Math.round(entry.duration),
      { pageCount, textItemCount, operations, error });
  }
}).observe({ entryTypes: ["measure", "longtask"] });
```

3. Select the genuine PDF privately. If the page stalls, note the last completed stage, count, elapsed time, and whether **Cancel PDF processing** or **Enter policy details manually** responds. Share only these values. Keep PDF content, filenames, console stack data, screenshots and browser profiler exports private.
4. `worker-start` without `worker-ready` points to startup or bootstrap. `pdf-js-start` without completed loading points to PDF.js startup or document loading. The latest `page-extracted` count shows how far text collection got. `layout`, `classification`, `fields` and `validation` are emitted after those stages complete. `worker-stop` records the terminal category. If the console and page fail to respond, report the last event already displayed and whether other tabs remain responsive.

## Remaining limitations

The six-page genuine schedule was never used in development. Its freeze was not reproduced and cannot be called resolved from fictional fixtures. Browser or OS resource exhaustion can still be relevant if the whole tab stops responding before the page deadline can run. The existing limits after PDF loading and the explicit complexity error remain in place. Private local acceptance is still needed.
