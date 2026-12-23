import {
  Contract,
  ContractFactory,
  BrowserProvider,
  JsonRpcProvider,
  Wallet,
  ZeroAddress,
} from 'ethers';
import fs from 'node:fs';
import { compile } from './compile.js';

export async function deploy(signer, artifact = compile()) {
  const c = await new ContractFactory(artifact.abi, artifact.bytecode, signer).deploy();
  const receipt = await c.deploymentTransaction().wait();
  return {
    address: c.target,
    start: receipt.blockNumber,
    chainId: Number((await signer.provider.getNetwork()).chainId),
  };
}

export async function local(dir) {
  const ganache = (await import('ganache')).default;
  const file = dir && dir + '/local.json';
  let config = file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : null;
  const mnemonic = config?.mnemonic || Wallet.createRandom().mnemonic.phrase;
  const engine = ganache.provider({
    logging: { quiet: true },
    chain: { chainId: 1337, hardfork: 'shanghai' },
    wallet: { mnemonic, totalAccounts: 6 },
    database: dir ? { dbPath: dir + '/blocks' } : {},
    miner: { timestampIncrement: 'clock' },
  });
  const rpc = new BrowserProvider(engine, undefined, { cacheTimeout: -1 });
  rpc.pollingInterval = 100;
  const signers = await rpc.listAccounts();
  const artifact = compile();
  if (!config) {
    config = { ...(await deploy(signers[0], artifact)), mnemonic };
    const c = new Contract(config.address, artifact.abi, rpc);
    if (dir) await seed(c, signers);
    if (file) fs.writeFileSync(file, JSON.stringify(config), { mode: 0o600 });
  }
  const contract = new Contract(config.address, artifact.abi, rpc);
  if ((await contract.owner()) !== signers[0].address) throw Error('Local chain mismatch');
  return {
    rpc,
    contract,
    signers,
    start: config.start,
    chainId: config.chainId,
    stop: async () => {
      rpc.destroy();
      await engine.disconnect();
    },
  };
}

export async function remote() {
  const rpc = new JsonRpcProvider(process.env.RPC_URL, undefined, { cacheTimeout: -1 });
  const { address, start, chainId } = process.env.DEPLOYMENT_JSON
    ? JSON.parse(process.env.DEPLOYMENT_JSON)
    : JSON.parse(fs.readFileSync(process.env.DEPLOYMENT || 'deployment.json'));
  if (chainId !== Number((await rpc.getNetwork()).chainId)) throw Error('Incorrect RPC network');
  const artifact = compile();
  if (!Number.isSafeInteger(start) || start < 0 || start > (await rpc.getBlockNumber()))
    throw Error('Invalid deployment block');
  if ((await rpc.getCode(address)) !== artifact.runtime)
    throw Error('Contract bytecode does not match this release');
  const contract = new Contract(address, artifact.abi, rpc);
  await contract.owner();
  return { rpc, contract, start, chainId, stop: () => rpc.destroy() };
}

async function seed(c, s) {
  const send = async (i, fn, ...args) => {
    await (await c.connect(s[i])[fn](...args)).wait();
  };
  const actors = [
    'Registry admin',
    'MediSure Labs',
    'Atlas Distribution',
    'Harbor Pharmacy',
    'Willow Pharmacy',
  ];
  for (let i = 1; i < actors.length; i++)
    await send(0, 'enroll', s[i].address, Math.min(i, 3), actors[i]);
  const day = Math.floor(Date.now() / 86400000);
  for (const [batch, product, n, age, life, pharmacy] of [
    ['MS-410', 'Lunava 10 mg', 12, 98, 240, 4],
    ['MS-411', 'Orivex 250 mg', 24, 80, 365, 3],
    ['MS-412', 'Calyra 5 mg', 32, 56, 520, 4],
    ['MS-413', 'Novara 500 mg', 20, 40, 490, 3],
    ['MS-414', 'Virelle 20 mg', 16, 18, 630, 3],
  ]) {
    await send(1, 'register', batch, product, (day - age) * 86400, (day + life) * 86400, n);
    const ids = Array.from(
      { length: n / 2 },
      (_, i) => batch + '-' + String(i + 1).padStart(3, '0'),
    );
    await send(1, 'offer', batch, ids, s[2].address);
    if (batch === 'MS-414') continue;
    await send(2, 'accept', batch, ids);
    const next = ids.slice(0, Math.ceil(n / 4));
    await send(2, 'offer', batch, next, s[pharmacy].address);
    if (batch !== 'MS-413') await send(pharmacy, 'accept', batch, next);
    if (batch === 'MS-410') await send(1, 'recall', batch, 'Packaging seal review');
  }
}

export function project(events, owner) {
  const orgs = [{ account: owner, role: 0, org: 'Registry admin' }],
    batches = [],
    packs = new Map();
  for (const e of events) {
    if (e.type === 'Enrolled') orgs.push(e);
    if (e.type === 'Registered') {
      batches.push({ ...e, recalled: false });
      for (let i = 1; i <= e.count; i++) {
        const id = e.batch + '-' + String(i).padStart(3, '0');
        packs.set(id, { id, batch: e.batch, holder: e.actor, pending: null });
      }
    }
    if (e.type === 'Recalled')
      Object.assign(
        batches.find((b) => b.batch === e.batch),
        { recalled: true, reason: e.reason },
      );
    for (const id of e.ids || []) {
      const p = packs.get(id);
      if (e.type === 'Offered') p.pending = e.recipient;
      if (e.type === 'Accepted') {
        p.holder = e.actor;
        p.pending = null;
      }
      if (e.type === 'Cancelled') p.pending = null;
    }
  }
  return {
    orgs,
    batches: batches.reverse(),
    packs: [...packs.values()],
    events: events.slice().reverse(),
  };
}

// Replay a bounded demo deployment from canonical logs. No stale DB custody cache.
export async function readState(chain) {
  const { rpc, contract, start, chainId, signers } = chain;
  const tip = await rpc.getBlock('latest');
  const events = [];
  for (let block = start; block <= tip.number; block += 1000) {
    const logs = await rpc.getLogs({
      address: contract.target,
      fromBlock: block,
      toBlock: Math.min(tip.number, block + 999),
    });
    for (const l of logs) {
      const e = contract.interface.parseLog(l);
      if (!e || e.name === 'OwnershipTransferred') continue;
      events.push({
        ...e.args.toObject(),
        type: e.name,
        hash: l.transactionHash,
        block: l.blockNumber,
      });
    }
  }
  const state = project(
    JSON.parse(JSON.stringify(events, (_, x) => (typeof x === 'bigint' ? Number(x) : x))),
    await contract.owner({ blockTag: tip.number }),
  );
  return {
    ...state,
    address: contract.target,
    chainId,
    block: tip.number,
    local: !!signers,
    accounts: signers?.map((s) => s.address),
    abi: signers ? undefined : contract.interface.format(),
    explorer: process.env.EXPLORER,
  };
}

export async function inspect(chain, state, id) {
  const [p, b, expired] = await chain.contract.inspect(id, { blockTag: state.block });
  const item = state.packs.find((x) => x.id === id);
  if (!item && p.holder === ZeroAddress) return null;
  const batch = state.batches.find((x) => x.batch === p.batch);
  if (
    !item ||
    !batch ||
    item.holder !== p.holder ||
    (item.pending || ZeroAddress) !== p.pending ||
    batch.recalled !== b.recalled ||
    batch.product !== b.product ||
    batch.until !== Number(b.until) ||
    batch.actor !== b.maker ||
    batch.reason !== (b.reason || undefined)
  )
    throw Error('State reconciliation failed');
  return { ...item, ...batch, expired: expired || Date.now() >= batch.until * 1000 };
}

export async function proof(chain, hash) {
  const r = await chain.rpc.getTransactionReceipt(hash);
  if (!r || r.to !== chain.contract.target || r.status !== 1) return null;
  const log = r.logs.find((l) => l.address === chain.contract.target);
  if (!log) return null;
  const event = chain.contract.interface.parseLog(log);
  if (!event) return null;
  const block = await chain.rpc.getBlock(r.blockNumber);
  if (block.hash !== r.blockHash) throw Error('Chain changed during lookup');
  return {
    chainId: chain.chainId,
    contract: r.to,
    transaction: r.hash,
    block: r.blockNumber,
    blockHash: r.blockHash,
    signer: r.from,
    gasUsed: r.gasUsed.toString(),
    event: event.name,
    record: event.args.toObject(),
  };
}
