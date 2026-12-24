import test from 'node:test';
import assert from 'node:assert/strict';
import { Contract, JsonRpcProvider, Wallet } from 'ethers';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { deploy } from '../src/chain.js';
import ganache from 'ganache';

// Exercise remote mode entirely on loopback, without spending testnet funds.
test(
  'RPC deployment, independent signing and public verifier API',
  { timeout: 150000 },
  async (t) => {
    const rpcServer = ganache.server({ logging: { quiet: true } });
    await rpcServer.listen(0, '127.0.0.1');
    const RPC_URL = 'http://127.0.0.1:' + rpcServer.address().port;
    const provider = new JsonRpcProvider(RPC_URL);
    provider.pollingInterval = 150;
    const dir = mkdtempSync(path.join(os.tmpdir(), 'pharma-test-'));
    const DEPLOYMENT = path.join(dir, 'deployment.json');
    let child;
    t.after(async () => {
      if (child && child.exitCode === null) {
        const done = once(child, 'exit');
        child.kill();
        await done;
      }
      provider.destroy();
      await rpcServer.close();
      rmSync(dir, { recursive: true, force: true });
    });
    const [owner, maker] = await provider.listAccounts();
    const config = await deploy(owner);
    writeFileSync(DEPLOYMENT, JSON.stringify(config));
    child = spawn(process.execPath, ['src/server.js'], {
      env: { ...process.env, HOST: '127.0.0.1', DATA_DIR: dir, RPC_URL, DEPLOYMENT, PORT: '0' },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const root = await new Promise((resolve, reject) => {
      child.stdout.on('data', (buf) => {
        const m = buf.toString().match(/ready at (http:\/\/127.0.0.1:\d+)/);
        if (m) resolve(m[1]);
      });
      child.once('exit', () => reject(Error('Server closed')));
    });
    const post = (route, data) =>
      fetch(root + '/api/' + route, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(data),
      });
    let headers = {};
    const get = async () => await (await fetch(root + '/api/state', { headers })).json();
    async function login(account) {
      const wallet = new Wallet(
        rpcServer.provider.getInitialAccounts()[account.address.toLowerCase()].secretKey,
      );
      const { nonce, message } = await (
        await post('challenge', { address: account.address })
      ).json();
      const signature = await wallet.signMessage(message);
      const { key } = await (await post('login', { nonce, signature })).json();
      assert.equal((await post('login', { nonce, signature })).status, 401);
      headers = { Authorization: 'Bearer ' + key };
    }
    const state = await get();
    assert.equal(state.local, false);
    assert.equal((await (await fetch(root + '/healthz')).json()).mode, 'network');
    assert.equal(state.accounts, undefined);
    assert.equal((await post('demo', { id: 'VALID' })).status, 404);
    const c = new Contract(config.address, state.abi, owner);
    await (await c.enroll(maker.address, 1, 'Test Labs')).wait();
    await (await c.connect(maker).register('MED', 'Demo 5 mg', 1, 2400000000, 2)).wait();
    const id = 'MED-001';
    assert.equal((await get()).events.length, 0);
    await login(maker);
    assert.equal((await get()).packs.length, 2);
    const event = (await get()).events[0];
    const proof = await (await fetch(root + '/api/proof/' + event.hash)).json();
    assert.equal(proof.signer, maker.address);
    assert.equal(proof.event, 'Registered');
    assert.equal(proof.record.batch, 'MED');
    assert.equal(proof.contract, config.address);
    for (let n = 1; n <= 4; n++) {
      const result = await (await post('verify', { id })).json();
      assert.equal(result.count, n);
      assert.equal(result.pack.holder, maker.address);
    }
    assert.equal((await get()).alerts.length, 0);
    await login(owner);
    assert.equal((await get()).alerts[0].kind, 'Frequent scans');
    assert.equal((await post('report', { id, kind: 'Damaged seal' })).status, 200);
    assert.equal((await post('report', { id, kind: 'free text' })).status, 400);
    assert.equal((await post('verify', { id: '<invalid>' })).status, 400);
    assert.equal((await (await post('verify', { id: 'UNKNOWN' })).json()).pack, null);
    await (await c.connect(maker).recall('MED', 'Seal defect')).wait();
    assert.equal((await (await post('verify', { id })).json()).pack.recalled, true);
  },
);
