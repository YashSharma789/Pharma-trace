import { randomBytes } from 'node:crypto';
import { verifyMessage, getAddress } from 'ethers';
import { workspace } from './scope.js';
const sessions = new Map(),
  challenges = new Map();
const token = () => randomBytes(32).toString('hex');
setInterval(() => {
  for (const map of [sessions, challenges])
    for (const [k, v] of map) if (v.until < Date.now()) map.delete(k);
}, 60000).unref();
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { local, remote, readState, inspect, proof } from './chain.js';
const dir = process.env.DATA_DIR || '.data';
mkdirSync(dir, { recursive: true });
const port = Number(process.env.PORT || 3000);
const isLocal = !process.env.RPC_URL;
if (isLocal && (process.env.DEPLOYMENT_JSON || process.env.REQUIRE_NETWORK === '1'))
  throw Error('Missing RPC_URL for network deployment');
console.log(
  isLocal
    ? 'Starting private demo chain. The first launch seeds sample transactions.'
    : 'Opening deployment',
);
const chain = await (isLocal ? local(dir) : remote());
const db = new DatabaseSync(dir + '/' + chain.contract.target + '.sqlite');
db.exec(
  'CREATE TABLE IF NOT EXISTS scans(id TEXT, at INTEGER); CREATE INDEX IF NOT EXISTS byTime ON scans(at); CREATE TABLE IF NOT EXISTS alerts(id TEXT, at INTEGER, kind TEXT)',
);
const state = async () => ({
  ...(await readState(chain)),
  alerts: db.prepare('SELECT * FROM alerts ORDER BY rowid DESC LIMIT 100').all(),
});
const invalid = (message) => {
  throw Object.assign(new Error(message), { client: true });
};
const limits = new Map();
setInterval(() => {
  for (const [ip, v] of limits) if (v.until < Date.now()) limits.delete(ip);
}, 60000).unref();
const server = createServer(async (req, res) => {
  const json = (value, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(value, (_, v) => (typeof v === 'bigint' ? v.toString() : v)));
  };
  try {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' blob: data:; media-src blob: 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    );
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (
      isLocal &&
      !['localhost:' + server.address().port, '127.0.0.1:' + server.address().port].includes(
        req.headers.host,
      )
    )
      return json({ error: 'Local demo only' }, 403);
    const path = req.url.split('?')[0];
    if (req.method === 'GET') {
      if (path === '/healthz')
        return json({
          ok: true,
          chainId: chain.chainId,
          block: await chain.rpc.getBlockNumber(),
          mode: isLocal ? 'local' : 'network',
        });
      if (/^\/api\/proof\/0x[0-9a-fA-F]{64}$/.test(path)) {
        const result = await proof(chain, path.split('/').pop());
        return result
          ? json(result)
          : json({ error: 'No matching successful contract receipt' }, 404);
      }
      if (path === '/api/state') {
        if (isLocal) return json(await state());
        const key = req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
        const session = sessions.get(key);
        if (req.headers.authorization && (!session || session.until <= Date.now()))
          return json({ error: 'Session expired. Connect again.' }, 401);
        if (!session)
          return json({
            address: chain.contract.target,
            chainId: chain.chainId,
            block: await chain.rpc.getBlockNumber(),
            abi: chain.contract.interface.format(),
            explorer: process.env.EXPLORER,
            local: false,
            orgs: [],
            batches: [],
            packs: [],
            events: [],
            alerts: [],
          });
        return json(workspace(await state(), session.actor));
      }
      const name = path === '/' ? '/index.html' : path;
      if (!/^\/[\w.-]+\.(html|js|css|woff2|svg)$/.test(name))
        return json({ error: 'Not found' }, 404);
      let bytes;
      try {
        bytes = readFileSync('dist' + name);
      } catch {
        return json({ error: 'Not found' }, 404);
      }
      res.setHeader(
        'Content-Type',
        {
          html: 'text/html',
          js: 'text/javascript',
          css: 'text/css',
          woff2: 'font/woff2',
          svg: 'image/svg+xml',
        }[name.split('.').pop()],
      );
      return res.end(bytes);
    }
    if (
      req.method !== 'POST' ||
      req.headers['content-type'] !== 'application/json' ||
      (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
    )
      return json({ error: 'Invalid request' }, 403);
    const now = Date.now(),
      ip = req.socket.remoteAddress;
    if (!limits.has(ip) || limits.get(ip).until < now) limits.set(ip, { until: now + 60000, n: 0 });
    if (++limits.get(ip).n > 90) return json({ error: 'Slow down and retry in one minute' }, 429);
    let raw = '';
    req.setEncoding('utf8');
    for await (const part of req) {
      raw += part;
      if (raw.length > 8192) invalid('Request too large');
    }
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      invalid('Invalid body');
    }
    if (path === '/api/demo' && !isLocal) return json({ error: 'Not found' }, 404);
    if (!body || typeof body !== 'object') invalid('Invalid body');
    if (!isLocal && path === '/api/challenge') {
      let actor;
      try {
        actor = getAddress(body.address);
      } catch {
        invalid('Invalid wallet address');
      }
      const nonce = token();
      const message = [
        req.headers.host + ' wants you to sign in to PharmaTrace',
        actor,
        '',
        'Access your organization dashboard. This does not send a transaction.',
        'Chain ID: ' + chain.chainId,
        'Contract: ' + chain.contract.target,
        'Nonce: ' + nonce,
        'Expires: ' + new Date(now + 120000).toISOString(),
      ].join('\n');
      challenges.set(nonce, { message, actor, until: now + 120000 });
      return json({ nonce, message });
    }
    if (!isLocal && path === '/api/login') {
      const entry = challenges.get(body.nonce);
      challenges.delete(body.nonce);
      let recovered;
      if (entry && entry.until > now) {
        try {
          recovered = verifyMessage(entry.message, body.signature);
        } catch {}
      }
      if (!entry || recovered !== entry.actor)
        return json({ error: 'Sign-in failed. Reconnect your wallet.' }, 401);
      const key = token();
      sessions.set(key, { actor: entry.actor, until: now + 3600000 });
      return json({ key });
    }
    if (path === '/api/logout') {
      sessions.delete(req.headers.authorization?.split(' ')[1]);
      return json({ ok: true });
    }
    if (path === '/api/demo' && isLocal) {
      const { actor, method, args } = body;
      const signer = chain.signers.find((s) => s.address === actor);
      if (
        !signer ||
        !['register', 'offer', 'accept', 'cancel', 'recall', 'enroll'].includes(method) ||
        !Array.isArray(args)
      )
        invalid('Unknown demo action');
      let receipt;
      try {
        const c = chain.contract.connect(signer);
        await c[method].staticCall(...args);
        receipt = await (await c[method](...args)).wait();
      } catch (e) {
        invalid(e.reason || 'Transaction rejected. Check the input and refresh the ledger.');
      }
      return json({ hash: receipt.hash });
    }
    const { id } = body;
    if (typeof id !== 'string' || !/^[A-Z0-9-]{1,32}$/.test(id))
      invalid('Enter a pack code containing letters, numbers or hyphens.');
    const flag = (kind) => db.prepare('INSERT INTO alerts VALUES(?,?,?)').run(id, now, kind);
    if (path === '/api/report') {
      if (
        !['Damaged seal', 'Label mismatch', 'Possible code copy', 'Unexpected shipment'].includes(
          body.kind,
        )
      )
        invalid('Invalid reason');
      flag(body.kind);
      return json({ ok: true });
    }
    if (path === '/api/verify') {
      const snapshot = await readState(chain);
      const pack = await inspect(chain, snapshot, id);
      db.prepare('DELETE FROM scans WHERE at<?').run(now - 600000);
      db.prepare('INSERT INTO scans VALUES(?,?)').run(id, now);
      const count = db.prepare('SELECT COUNT(*) AS n FROM scans WHERE id=?').get(id).n;
      if (!pack && count === 1) flag('Unknown identifier');
      if (pack && count === 4) flag('Frequent scans');
      return json({
        pack,
        count,
        block: snapshot.block,
        names: Object.fromEntries(
          snapshot.orgs
            .filter((o) => pack && [pack.actor, pack.holder, pack.pending].includes(o.account))
            .map((o) => [o.account, o.org]),
        ),
        events: snapshot.events
          .filter((e) => pack && e.batch === pack.batch && (!e.ids || e.ids.includes(id)))
          .map((e) => (e.ids ? { ...e, ids: [id] } : e)),
      });
    }
    return json({ error: 'Not found' }, 404);
  } catch (e) {
    if (!e.client) console.error(e.shortMessage || e.message);
    json(
      {
        error: e.client
          ? e.message
          : 'Unable to confirm ledger state. Retry before relying on this record.',
      },
      e.client ? 400 : 503,
    );
  }
});
server.listen(port, isLocal ? '127.0.0.1' : process.env.HOST || '127.0.0.1', () =>
  console.log('PharmaTrace ready at http://127.0.0.1:' + server.address().port),
);
for (const sig of ['SIGINT', 'SIGTERM'])
  process.once(sig, () =>
    server.close(async () => {
      db.close();
      await chain.stop();
      process.exit(0);
    }),
  );
