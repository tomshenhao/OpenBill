# Task 010.6 · Local electricity pricing lab

From the repository root, run `npm run dev:pricing-lab`. Open
`http://127.0.0.1:3115/pricing-lab/` or `http://127.0.0.1:3115/zh/pricing-lab/`.
This is a separate Node process. The regular OpenBill development server can
run alongside it. The lab reads the Task 010.5 Contact snapshot from the ignored
`.local-data/incoming/` directory when it starts. Keep the original bytes and
restart the lab if you replace the snapshot.

Task 010.7 adds Mercury and GLOBUG from the supplied EIEP14A v1.0 CSV snapshots
in the same ignored directory. Pick the supplier and select **Update plans**.
Mercury requires an explicit existing-plan variant and measured-read scenario.
GLOBUG requires an existing prepaid account and prepay meter, and new signups
are blocked. The compatible Mercury flat-rate view can show Contact Basic for
the same scenario. See the maintainer's local Task 010.7 report for results.

Select **Load 200 kWh example** to compare the North Shore standard-user plans
on `UNET / WRHSU / ALB0331UNET`. It assumes a communicating smart meter for a
new customer and allocates 160 kWh to 07:00–09:00 on any day and 40 kWh to
weekday 21:00–24:00. The
other windows receive zero. The example shows fixed charges, plan-specific rates,
the applicable levy, GST and the estimated 30-day cost. Broadband eligibility
remains unresolved in this example. To enter a new scenario, use invented usage,
choose the user type and category, set the test eligibility assumptions and use
**Update plans** to refresh any required time windows. Enter explicit kWh for
every window, including zero, then select **Compare plans**. Every compatible
plan prices the same allocation. Changing scope clears the previous allocation.

The dedicated process binds to IPv4 loopback and checks the request host and
form origin. It serves rendered comparisons without a raw-data endpoint, client
bundle or browser persistence. The Next.js application and its static export
have no lab route. Plans show a base electricity scenario under stated test
conditions. Publication approval and verified live eligibility remain separate.

`npm run test:pricing-lab` runs the lab browser suite. The real-snapshot tests
require the ignored source and `.local-data/contact-0105-expected.json` from
Task 010.5. They replay all 40 independent cases and exercise manual entry in
the browser. On a checkout without those files, the real-data tests are marked
skipped and the boundary tests still run.

The Mercury and GLOBUG cases use `.local-data/task010-7-expected.json` and the
two ignored CSV files. These cases cover 84 independent checks and local
browser flows. Keep the expected charge breakdowns in the ignored directory.
