import { pricingLabCopy, pricingLabReason } from "../../src/i18n/pricing-lab.ts";
import { localWeekdays } from "./contact-local.ts";
import { compareLocalPrices, pricingRegions, pricingSuppliers } from "./pricing-lab-model.ts";

type Locale = keyof typeof pricingLabCopy;
type Comparison = ReturnType<typeof compareLocalPrices>;
const escape = (text: string) => text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
const option = (value: string, label: string, selected: string) => `<option value="${escape(value)}" ${value === selected ? "selected" : ""}>${escape(label)}</option>`;
const time = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const nzd = new Intl.NumberFormat("en-NZ", { style: "currency", currency: "NZD" });
const money = (cents: bigint) => nzd.format(Number(cents) / 100);
const nzdRate = new Intl.NumberFormat("en-NZ", { style: "currency", currency: "NZD", maximumFractionDigits: 6 });
const rate = (n: number) => nzdRate.format(n);
function scheduleLabel(schedule: { daytype: string | null; starttime?: string | null; endtime?: string | null }, t: typeof pricingLabCopy.en) {
  const daytype = schedule.daytype ?? "ANY";
  const days = daytype === "WD" ? t.weekdays : daytype === "WE" ? t.weekends : daytype === "ANY" ? t.everyDay :
    daytype.split(" ").map((day) => t.dayNames.find((_, i) => localWeekdays[i] === day) ?? day).join(", ");
  return `${days} ${schedule.starttime && schedule.endtime ? `${schedule.starttime}–${schedule.endtime}` : t.allDay}`;
}

const styles = `
  :root { color-scheme: light; font-family: system-ui,sans-serif; color:#142c35; background:#f4f7f5 }
  * { box-sizing:border-box } body { margin:0 } main { max-width:72rem; margin:auto; padding:clamp(1rem,4vw,3rem) }
  header { border-bottom:1px solid #b8cec5; padding-bottom:1rem; margin-bottom:1.25rem } h1 { margin:.35rem 0; letter-spacing:-.04em; font-size:clamp(2rem,5vw,3.25rem) }
  h2,h3 { margin-top:0 } header a { float:right } a { color:#006057 } p { line-height:1.5 }
  .panel, article { padding:1rem; border:1px solid #b8cec5; border-radius:.7rem; background:white; min-width:0 }
  .fields, .cards { display:grid; gap:.8rem; grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr)) }
  .checks, .actions { display:flex; flex-wrap:wrap; gap:.65rem 1.4rem; margin-top:1rem }
  input:not([type=checkbox]),select { width:100%; padding:.52rem; min-height:2.5rem; margin-top:.25rem; border:1px solid #64857b; border-radius:.35rem; background:white; color:inherit; font:inherit }
  fieldset { margin:1rem 0 0; border:1px solid #b8cec5; border-radius:.45rem } legend { font-weight:600 }
  button { padding:.6rem .8rem; font:inherit; color:#005047; border:1px solid #00635a; border-radius:.4rem; background:#e9f3ef; cursor:pointer }
  button.primary { color:white; background:#00635a } :focus-visible { outline:3px solid #00635a; outline-offset:3px }
  section { margin-top:1.5rem } .status { color:#005047; font-weight:600 } .blocked { color:#8d381a; font-weight:600 }
  .total strong { display:block; font-size:1.6rem } .details { overflow:auto } table { border-collapse:collapse; width:100%; font-size:.85rem }
  th,td { padding:.35rem; text-align:left; border-bottom:1px solid #d5e2dc } td:last-child,th:last-child { text-align:right }
  dl div { display:flex; justify-content:space-between; gap:1rem } dt,dd { margin:0 } summary { cursor:pointer }
`;

export function renderPricingLab(locale: Locale, data?: Comparison) {
  const t = pricingLabCopy[locale];
  const path = locale === "zh" ? "/zh/pricing-lab/" : "/pricing-lab/";
  const alternate = locale === "zh" ? "/pricing-lab/" : "/zh/pricing-lab/";
  const content = data ? renderComparison(data, locale, path) : `<p class="panel" role="alert">${t.missing}</p>`;
  return `<!doctype html><html lang="${locale === "zh" ? "zh-Hans-NZ" : "en-NZ"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${t.title} | OpenBill</title><style>${styles}</style></head><body><main><header><a href="${alternate}">${t.language}</a><div>${t.scope}</div><h1>${t.title}</h1><p>${t.intro}</p></header>${content}</main></body></html>`;
}

function renderComparison(data: Comparison, locale: Locale, path: string) {
  const t = pricingLabCopy[locale];
  const regions = pricingRegions.northShore;
  const form = `<form class="panel" method="post" action="${path}"><input type="hidden" name="context" value="${escape(data.formContext)}"><div class="fields">
    <label>${t.supplier}<select name="supplier">${Object.entries(pricingSuppliers).map(([id, s]) => option(id, s.name, data.supplier)).join("")}</select></label>
    <label>${t.region}<select name="region">${option("northShore", `${t.northShore} · ${regions.network}`, "northShore")}</select></label>
    <label>${t.user}<select name="user">${option("N", t.standard, data.lowFixed)}${option("Y", t.low, data.lowFixed)}</select></label>
    <label>${t.category}<select name="category">${data.availableCategories.map((id) => option(id, id, data.category)).join("")}</select></label>
    <label>${t.usage}<input name="kwh" inputmode="decimal" maxlength="16" value="${escape(data.kwh)}"></label>
    ${data.supplier !== "contact" ? `<label>${t.start}<input type="date" name="start" min="2000-01-01" max="${data.startDay}" value="${data.start}"></label>` : ""}
    ${data.supplier === "mercury" ? `<label>${t.plan}<select name="plan">${option("", t.choosePlan, data.confirmedPlan)}${data.plans.map((p) => option(p.planid, `${p.description} · ${p.planid}`, data.confirmedPlan)).join("")}</select></label>` : ""}</div>
    <div class="checks">${data.supplier !== "globug" ? `<label><input type="checkbox" name="smart" value="yes" ${data.smart ? "checked" : ""}> ${t.meter}</label>` : ""}
    ${data.supplier === "contact" ? `<label><input type="checkbox" name="broadband" value="yes" ${data.broadband ? "checked" : ""}> ${t.broadband}</label>` : ""}
    ${data.supplier === "mercury" ? `<label><input type="checkbox" name="existing" value="yes" ${data.existing ? "checked" : ""}> ${t.existing}</label><label><input type="checkbox" name="measured" value="yes" ${data.measured ? "checked" : ""}> ${t.measured}</label><label><input type="checkbox" name="compare-contact" value="yes" ${data.compareContact ? "checked" : ""}> ${t.compareContact}</label>` : ""}
    ${data.supplier === "globug" ? `<label><input type="checkbox" name="existing" value="yes" ${data.existing ? "checked" : ""}> ${t.existing}</label><label><input type="checkbox" name="prepaid" value="yes" ${data.prepaid ? "checked" : ""}> ${t.prepaid}</label>` : ""}</div>
    ${data.windows.length ? `<fieldset><legend>${t.allocation}</legend><p>${t.allocationHint}</p><div class="fields">${data.windows.map((w, i) => `<label>${w.days.map((day) => t.dayNames[localWeekdays.indexOf(day)]).join(", ")} · ${time(w.start)}–${time(w.end)}<input name="${w.id}" data-days="${w.days.join(",")}" data-start="${w.start}" inputmode="decimal" maxlength="16" value="${escape(data.allocationValues[i])}"></label>`).join("")}</div></fieldset>` : ""}
    <div class="actions"><button class="primary" name="action" value="calculate">${t.calculate}</button><button name="action" value="update">${t.update}</button>${data.supplier === "contact" ? `<button name="action" value="example">${t.example}</button>` : ""}</div>
    ${data.adjusted ? `<p role="status">${t.categoryChanged}</p>` : ""}${data.calculating && !data.validUsage ? `<p class="blocked" role="alert">${t.invalidUsage}</p>` : ""}</form>`;
  const cards = data.results.map(({ name, choice, reason, cost, quantities }) => {
    const charges = cost?.charges;
    const fixed = choice ? `<p>${t.fixed} <strong>${rate(choice.fixedNzd)}</strong></p>` : "";
    const bands = choice?.bands.map((band, i) => `<tr><th scope="row">${escape(band.description)}${band.schedules.map((s) => `<small style="display:block">${escape(scheduleLabel(s, t))}</small>`).join("")}</th><td>${rate(band.nzd)}/kWh</td>${charges && quantities ? `<td>${Number(quantities.get(band.id)) / 1000} kWh</td><td>${money(charges.usageLines[i].cents)}</td>` : ""}</tr>`).join("") ?? "";
    const levy = choice?.levyNzd === undefined ? "" : `<tr><th scope="row">${t.levy}</th><td>${rate(choice.levyNzd)}/kWh</td>${charges ? `<td>${escape(data.kwh)} kWh</td><td>${money(charges.adjustmentLines[0].cents)}</td>` : ""}</tr>`;
    const totals = charges ? `<p class="total">${t.total}<strong data-cost="${charges.totalCents}">${money(charges.totalCents)}</strong></p>` : "";
    const notice = reason ? `<p class="blocked">${t.blocked}</p><p>${escape(pricingLabReason(reason, locale))}</p>` : !cost ? `<p>${t.ready}</p>` : "";
    const breakdown = choice ? `<details ${cost ? "open" : ""}><summary>${t.beforeTax}</summary><div class="details"><table><thead><tr><th scope="col">${t.charge}</th><th scope="col">${t.rate}</th>${charges ? `<th scope="col">${t.quantity}</th><th scope="col">${t.amount}</th>` : ""}</tr></thead><tbody>${charges ? `<tr><th scope="row">${t.fixedLine}</th><td>${rate(choice.fixedNzd)}</td><td>${cost.days} ${t.days}</td><td>${money(charges.fixed)}</td></tr>` : ""}${bands}${levy}</tbody></table></div>${charges ? `<dl><div><dt>${t.subtotal}</dt><dd>${money(charges.subtotalCents)}</dd></div><div><dt>${t.gst}</dt><dd>${money(charges.gstCents)}</dd></div></dl>` : ""}</details>` : "";
    return `<article aria-label="${escape(name)}"><h3>${escape(name)}</h3>${choice ? `<p class="status">${t.partial}</p>` : ""}${notice}${totals}${fixed}${breakdown}</article>`;
  }).join("");
  const supplierNotice = data.supplier === "globug" ? t.prepaidNotice : data.supplier === "mercury" ? t.mercuryNotice : "";
  return `${form}<section><h2>${t.plans}</h2><p>${t.period} · ${data.start} – ${data.end} · ${regions.network} / ${escape(data.category)} / ${regions.nsp}</p><p>${t.restrictions}</p>${supplierNotice ? `<p>${supplierNotice}</p>` : ""}<div class="cards">${cards}</div></section>`;
}
