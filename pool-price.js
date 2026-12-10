const baseRpc = "https://mainnet.base.org/";
const usdc = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const positions = new Map();

function parseDeposit(path, id) {
  if (typeof path !== "string" || typeof id !== "string" || !/^\d{1,78}$/.test(id)) return null;
  const pool = /^\/deposits\/8453-(0x[\da-f]{40})\/?$/i.exec(path)?.[1];
  if (!pool) return null;
  const encodedId = BigInt(id).toString(16);
  if (encodedId.length > 64) return null;
  return { pool: pool.toLowerCase(), id: encodedId.padStart(64, "0") };
}

async function readContracts(calls) {
  const request = calls.map(([to, data], id) => ({
    jsonrpc: "2.0",
    id,
    method: "eth_call",
    params: [{ to, data }, "latest"],
  }));
  const response = await fetch(baseRpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error("Base RPC is unavailable");
  const results = await response.json();
  if (!Array.isArray(results)) throw new Error("Invalid Base RPC response");
  return request.map(({ id }) => {
    const data = results.find(result => result?.id === id)?.result;
    if (typeof data !== "string" || !/^0x(?:[\da-f]{64})+$/i.test(data)) {
      throw new Error("Contract read failed");
    }
    return data.slice(2).match(/.{64}/g);
  });
}

const address = word => `0x${word.slice(-40).toLowerCase()}`;
const integer = word => BigInt(`0x${word}`);
const tick = word => Number(BigInt.asIntN(24, integer(word)));

async function readPosition(pool, id) {
  const [[asset0], [asset1], [manager], [spacing]] = await readContracts([
    [pool, "0x0dfe1681"], // token0()
    [pool, "0xd21220a7"], // token1()
    [pool, "0x47ccca02"], // nft()
    [pool, "0xd0c93a7c"], // tickSpacing()
  ]);
  const token0 = address(asset0);
  const token1 = address(asset1);
  const inverse = token0 === usdc;
  if (inverse === (token1 === usdc)) return null;
  const asset = inverse ? token1 : token0;
  const [position, [decimals]] = await readContracts([
    [address(manager), `0x99fbab88${id}`], // positions(uint256)
    [asset, "0x313ce567"], // decimals()
  ]);
  const tickSpacing = tick(spacing);
  if (position.length < 7 || address(position[2]) !== token0 || address(position[3]) !== token1 ||
      tickSpacing <= 0 || tick(position[4]) !== tickSpacing) return null;

  const lowerTick = tick(position[5]);
  const upperTick = tick(position[6]);
  const assetDecimals = Number(integer(decimals));
  if (lowerTick < -887272 || upperTick > 887272 || lowerTick >= upperTick || assetDecimals > 255) return null;
  const minUsableTick = Math.ceil(-887272 / tickSpacing) * tickSpacing;
  const maxUsableTick = Math.floor(887272 / tickSpacing) * tickSpacing;
  const fullLowTick = lowerTick <= minUsableTick;
  const fullHighTick = upperTick >= maxUsableTick;
  const scale = 10 ** (6 - assetDecimals);
  const toUsdc = ratio => inverse ? 1 / (ratio * scale) : ratio / scale;
  const first = fullLowTick ? (inverse ? null : 0) : toUsdc(1.0001 ** lowerTick);
  const second = fullHighTick ? (inverse ? 0 : null) : toUsdc(1.0001 ** upperTick);
  const [lower, upper] = inverse ? [second, first] : [first, second];
  if ((lower !== 0 && (!Number.isFinite(lower) || lower < 0)) ||
      (upper !== null && (!Number.isFinite(upper) || upper <= 0))) return null;
  return { lower, upper, lowerTick, upperTick, inverse, toUsdc };
}

async function readQuote({ pool, id }) {
  const key = pool + id;
  if (!positions.has(key)) {
    if (positions.size >= 32) positions.delete(positions.keys().next().value);
    positions.set(key, readPosition(pool, id).catch(error => {
      positions.delete(key);
      throw error;
    }));
  }
  const [position, [[sqrtPrice, currentTick]]] = await Promise.all([
    positions.get(key),
    readContracts([[pool, "0x3850c7bd"]]), // slot0()
  ]);
  if (!position) return { error: "unsupported" };
  const ratio = Number(integer(sqrtPrice)) / 2 ** 96;
  const price = position.toUsdc(ratio ** 2);
  if (!Number.isFinite(price) || price <= 0) throw new Error("Invalid pool price");
  const nowTick = tick(currentTick);
  const { lower, upper, lowerTick, upperTick, inverse } = position;
  const status = nowTick < lowerTick ? (inverse ? "above" : "below")
    : nowTick >= upperTick ? (inverse ? "below" : "above")
    : "inside";
  return { price, lower, upper, status, readAt: Date.now() };
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== "aero-usdc-quote" || !sender.url || sender.frameId !== 0) return;
  if (new URL(sender.url).origin !== "https://app.aero.xyz") return;
  const deposit = parseDeposit(message.path, message.id);
  if (!deposit) {
    reply({ error: "unsupported" });
    return;
  }
  readQuote(deposit).then(reply, () => reply({ error: "unavailable" }));
  return true;
});
