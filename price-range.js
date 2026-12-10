(() => {
  const interval = 15_000;
  const displayPrice = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const precisePrice = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 8,
  });
  const integer = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  });
  const percent = new Intl.NumberFormat("en-US", {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const clock = new Intl.DateTimeFormat("en-US", {
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  let panel;
  let active;
  let scheduled = false;

  function readPrice(text) {
    const price = text.trim();
    if (price === "∞") return Infinity;

    // Aero writes tiny prices as 0.0 followed by the subscript zero count.
    const tiny = /^0\.0([₀-₉]+)(\d+)$/.exec(price);
    if (tiny) {
      const zeros = Number(Array.from(tiny[1], digit => digit.charCodeAt(0) - 0x2080).join(""));
      return Number(`${tiny[2]}e-${zeros + tiny[2].length}`);
    }

    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(price)) return NaN;
    return Number(price.replaceAll(",", ""));
  }

  function readRow(label) {
    const row = label.parentElement;
    const pair = row.lastElementChild;
    if (row.firstElementChild !== label || pair === label || !pair) return null;

    const parts = /^([^/\s]+)\s*\/\s*([^/\s]+)$/.exec(pair.textContent.trim());
    if (!parts) return null;
    const [, left, right] = parts;
    const inverse = right.toUpperCase() === "USDC";
    if (inverse === (left.toUpperCase() === "USDC")) return null;
    const symbol = inverse ? left : right;

    const raw = row.textContent.slice(label.textContent.length, -pair.textContent.length).trim();
    const price = readPrice(raw);
    if (price === 0 && raw !== "0") return null;
    if (!Number.isFinite(price) && raw !== "∞") return null;
    return { symbol, price, inverse };
  }

  function findRange(main) {
    for (const label of main.querySelectorAll("span")) {
      if (label.textContent.trim() !== "Min price") continue;
      const maxRow = label.parentElement.nextElementSibling;
      const maxLabel = maxRow?.firstElementChild;
      if (maxLabel?.textContent.trim() !== "Max price") continue;

      const min = readRow(label);
      const max = readRow(maxLabel);
      if (!min || !max || min.symbol !== max.symbol || min.inverse !== max.inverse) continue;
      if (min.price > max.price || !Number.isFinite(min.price) || max.price === 0) continue;

      const lower = min.inverse ? 1 / max.price : min.price;
      const upper = min.inverse ? 1 / min.price : max.price;
      if (!Number.isFinite(lower) || (min.inverse && min.price > 0 && !Number.isFinite(upper))) continue;
      return { lower, upper, symbol: min.symbol, maxRow };
    }
    return null;
  }

  function formatPrice(price, precise = false) {
    if (price === Infinity) return "∞";
    if (price === 0) return "0";
    if (price >= 1e12 || price < 1e-8) return price.toExponential(precise ? 14 : 5);
    if (price < 0.01) return precisePrice.format(price);
    return (precise ? precisePrice : displayPrice).format(price);
  }

  function formatTick(value, step) {
    if (value === 0) return "0";
    const abs = Math.abs(value);
    if (abs >= 1e9) return `${Number((value / 1e9).toPrecision(4))}B`;
    if (abs >= 1e6) return `${Number((value / 1e6).toPrecision(4))}M`;
    if (abs >= 1e4 && step >= 100) return `${Number((value / 1e3).toPrecision(5))}k`;
    if (step >= 1) return integer.format(value);
    if (step < 1e-6) return value.toExponential(1);
    const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
    return Number(value.toFixed(decimals)).toString();
  }

  function buildRuler(lower, upper, spot) {
    const rangeWidth = upper - lower;
    if (!Number.isFinite(rangeWidth) || rangeWidth <= 0) return null;
    const hasSpot = Number.isFinite(spot) && spot > 0;
    const lo = hasSpot ? Math.min(lower, spot) : lower;
    const hi = hasSpot ? Math.max(upper, spot) : upper;
    const span = Math.max(hi - lo, rangeWidth);
    const pad = Math.max(span * 0.22, rangeWidth * 0.45);
    const rawMin = Math.max(0, lo - pad);
    const rawMax = hi + pad;
    const rawSpan = rawMax - rawMin;
    if (!Number.isFinite(rawSpan) || rawSpan <= 0) return null;

    const base = 10 ** Math.floor(Math.log10(rawSpan / 4));
    const candidates = [1, 2, 5, 10, 20, 50].map(mult => mult * base);
    let step = candidates[0];
    let min = 0;
    let max = 0;
    let intervals = 0;
    for (const candidate of candidates) {
      const a = Math.max(0, Math.floor(rawMin / candidate) * candidate);
      const b = Math.ceil(rawMax / candidate) * candidate;
      const n = Math.round((b - a) / candidate);
      step = candidate;
      min = a;
      max = b;
      intervals = n;
      if (n <= 5) break;
    }
    const domain = max - min;
    if (!Number.isFinite(domain) || domain <= 0 || intervals < 1) return null;

    const mantissa = Math.round(step / 10 ** Math.floor(Math.log10(step)));
    const subs = mantissa === 2 ? 4 : 5;
    const majors = [];
    for (let i = 0; i <= intervals; i++) {
      const val = Number((min + i * step).toPrecision(10));
      majors.push({ pct: (i / intervals) * 100, label: formatTick(val, step) });
    }
    const bandLeft = Math.min(100, Math.max(0, ((lower - min) / domain) * 100));
    const bandRight = Math.min(100, Math.max(bandLeft, ((upper - min) / domain) * 100));
    const marker = hasSpot ? Math.min(99, Math.max(1, ((spot - min) / domain) * 100)) : null;
    const key = `${min}:${max}:${step}:${subs}`;
    return { key, intervals, subs, majors, bandLeft, bandWidth: bandRight - bandLeft, marker };
  }

  function renderRuler(rulerEl, ruler) {
    if (rulerEl.dataset.rulerKey === ruler.key) return;
    rulerEl.dataset.rulerKey = ruler.key;
    const ticks = rulerEl.querySelector(".aero-range-ticks");
    const labels = rulerEl.querySelector(".aero-range-labels");
    ticks.textContent = "";
    labels.textContent = "";

    const total = ruler.intervals * ruler.subs;
    for (let i = 0; i <= total; i++) {
      const tick = document.createElement("span");
      tick.className = i % ruler.subs === 0 ? "is-major" : "is-minor";
      tick.style.left = `${(i / total) * 100}%`;
      ticks.append(tick);
    }
    for (let i = 0; i < ruler.majors.length; i++) {
      const { pct, label } = ruler.majors[i];
      const item = document.createElement("span");
      item.textContent = label;
      item.style.left = `${pct}%`;
      if (i === 0) item.className = "is-first";
      else if (i === ruler.majors.length - 1) item.className = "is-last";
      labels.append(item);
    }
  }

  function createPanel() {
    const card = document.createElement("section");
    card.setAttribute("data-aero-usdc-range", "");
    card.lang = "en";
    card.setAttribute("aria-label", "Deposit price range");
    card.innerHTML = `
      <div class="aero-range-head">
        <span class="aero-range-label" data-value="priceLabel">Current price</span>
        <span class="aero-range-status" data-value="status" role="status"></span>
      </div>
      <div class="aero-range-spot">
        <strong data-value="price"></strong>
        <span class="aero-range-unit" data-value="unit"></span>
      </div>
      <div class="aero-range-gauge" aria-hidden="true">
        <div class="aero-range-scale">
          <span class="aero-range-track">
            <span></span><span></span><span></span>
          </span>
          <span class="aero-range-band">
            <span></span><span></span><span></span>
          </span>
          <span class="aero-range-marker"></span>
        </div>
        <div class="aero-range-ruler">
          <div class="aero-range-ticks"></div>
          <div class="aero-range-labels"></div>
        </div>
      </div>
      <div class="aero-range-rows">
        <div class="aero-range-row" data-row="bounds">
          <span>Range</span>
          <span class="aero-range-bounds-inline">
            <strong data-value="lower"></strong>
            <span class="aero-range-muted">–</span>
            <strong data-value="upper"></strong>
          </span>
        </div>
        <div class="aero-range-row" data-row="distance" hidden>
          <span>To enter range</span>
          <span class="aero-range-delta">
            <strong data-value="distance"></strong>
            <span class="aero-range-muted" data-value="distancePct"></span>
          </span>
        </div>
        <div class="aero-range-row aero-range-meta">
          <span data-value="source"></span>
          <span class="aero-range-time" data-value="checkedAt"></span>
        </div>
      </div>`;
    return card;
  }

  function setText(name, text) {
    const element = panel.querySelector(`[data-value="${name}"]`);
    if (element.textContent !== text) element.textContent = text;
  }

  function render(range, state) {
    const { quote, error } = state;
    const fresh = quote && !error && Date.now() - quote.readAt <= 2 * interval;
    const status = fresh ? quote.status : quote ? "stale" : error ? "unavailable" : "loading";
    const labels = {
      inside: "In Range",
      below: "Below Range",
      above: "Above Range",
      stale: "Stale",
      unavailable: error === "unsupported" ? "Approx." : "Unavailable",
      loading: "Loading",
    };
    const bounds = quote ? { lower: quote.lower, upper: quote.upper ?? Infinity } : range;
    const precise = formatPrice(bounds.lower) === formatPrice(bounds.upper) ||
      (quote && [bounds.lower, bounds.upper].some(bound => bound !== quote.price &&
        formatPrice(bound) === formatPrice(quote.price)));
    const formattedBound = bound => (quote || !Number.isFinite(bound) || bound === 0 ? "" : "≈ ") +
      formatPrice(bound, precise);
    setText("unit", `USDC / ${range.symbol}`);
    setText("status", labels[status]);
    setText("priceLabel", status === "stale" ? "Last price" : "Current price");
    setText("price", quote ? formatPrice(quote.price, precise) : "—");
    setText("lower", formattedBound(bounds.lower));
    setText("upper", formattedBound(bounds.upper));
    panel.dataset.state = status;

    const gauge = panel.querySelector(".aero-range-gauge");
    const scale = panel.querySelector(".aero-range-scale");
    const rulerEl = panel.querySelector(".aero-range-ruler");
    const ruler = buildRuler(bounds.lower, bounds.upper, quote?.price);
    gauge.hidden = !ruler;
    scale.classList.toggle("has-price", Boolean(quote && ruler));
    if (ruler) {
      scale.style.setProperty("--aero-band-left", `${ruler.bandLeft}%`);
      scale.style.setProperty("--aero-band-width", `${ruler.bandWidth}%`);
      if (ruler.marker !== null) scale.style.setProperty("--aero-marker", `${ruler.marker}%`);
      renderRuler(rulerEl, ruler);
    }

    const outside = fresh && (status === "below" || status === "above");
    const distanceRow = panel.querySelector('[data-row="distance"]');
    distanceRow.hidden = !outside;
    if (outside) {
      const rising = status === "below";
      const boundary = rising ? bounds.lower : bounds.upper;
      const gap = Math.abs(boundary - quote.price);
      const change = gap / quote.price;
      const arrow = rising ? "↑" : "↓";
      const sign = rising ? "+" : "-";
      const pctText = change > 0 && change < 0.0001
        ? `(${sign}<0.01%)`
        : `(${sign}${percent.format(change)})`;
      if (gap > boundary * 1e-10) {
        setText("distance", `${arrow} ${sign}${formatPrice(gap)} USDC`);
        setText("distancePct", pctText);
      } else {
        setText("distance", rising ? "At lower bound" : "At upper bound");
        setText("distancePct", "");
      }
    }

    const source = quote
      ? (status === "stale" ? "Base · Stale" : "Base")
      : error === "unsupported" ? "From page"
      : error ? "Base · Retrying"
      : "Base";
    const checkedAt = quote
      ? clock.format(quote.readAt)
      : error === "unsupported" ? "No live Base pool"
      : error ? "RPC unavailable"
      : "Reading pool";
    setText("source", source);
    setText("checkedAt", checkedAt);
  }

  async function refresh(state) {
    state.requestedAt = Date.now();
    state.pending = true;
    try {
      const response = await chrome.runtime.sendMessage({
        type: "aero-usdc-quote",
        path: state.path,
        id: state.id,
      });
      state.error = response.error;
      if (!state.error) state.quote = response;
    } catch {
      state.error = "unavailable";
    } finally {
      state.pending = false;
      if (active === state) scheduleUpdate();
    }
  }

  function update() {
    scheduled = false;
    const path = location.pathname;
    const main = document.querySelector("main");
    const range = /^\/deposits\/[^/]+\/?$/.test(path) && main && findRange(main);
    if (!range) {
      panel?.remove();
      panel = undefined;
      active = undefined;
      return;
    }

    const id = new URLSearchParams(location.search).get("id");
    const key = `${path}?${id}:${range.symbol}`;
    if (active?.key !== key) {
      const supportsLivePrice = /^\/deposits\/8453-0x[\da-f]{40}\/?$/i.test(path) && /^\d{1,78}$/.test(id ?? "");
      active = { key, path, id, requestedAt: 0, error: supportsLivePrice ? undefined : "unsupported" };
    }
    panel ??= createPanel();
    render(range, active);
    if (range.maxRow.nextElementSibling !== panel) range.maxRow.after(panel);

    if (!document.hidden && !active.pending && active.error !== "unsupported" &&
        Date.now() - active.requestedAt >= interval) refresh(active);
  }

  function scheduleUpdate() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }

  new MutationObserver(records => {
    if (records.some(record => !panel?.contains(record.target))) scheduleUpdate();
  }).observe(document.body, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  window.addEventListener("popstate", scheduleUpdate);
  document.addEventListener("visibilitychange", scheduleUpdate);
  setInterval(() => {
    if (active && !document.hidden && !active.pending && active.error !== "unsupported" &&
        Date.now() - active.requestedAt >= interval) scheduleUpdate();
  }, 1_000);
  update();
})();
