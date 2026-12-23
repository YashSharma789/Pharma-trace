import test from 'node:test';
import assert from 'node:assert/strict';
import { local, readState, inspect } from '../src/chain.js';

test('PharmaTrace EVM integration', async (t) => {
  const chain = await local();
  t.after(() => chain.stop());
  const { signers: s, contract, rpc } = chain;
  const addr = (i) => s[i].address;
  const run = async (i, fn, ...args) => {
    const r = await (await contract.connect(s[i])[fn](...args)).wait();
    assert.equal(r.status, 1);
    return r;
  };
  const deny = async (i, fn, ...args) =>
    assert.rejects(
      contract.connect(s[i])[fn].staticCall(...args),
      (e) => e.code === 'CALL_EXCEPTION',
    );
  const ts = (await rpc.getBlock('latest')).timestamp;
  const reg = (id = 'LOT-51', n = 10) => [id, 'Demo 10 mg', ts - 86400, ts + 3600, n];
  const id = 'LOT-51',
    ids = ['LOT-51-001', 'LOT-51-002'],
    one = ids.slice(0, 1);
  await t.test('owner enrolls independent organizations', async () => {
    await deny(2, 'enroll', addr(1), 1, 'Fake');
    for (let i = 1; i <= 4; i++) await run(0, 'enroll', addr(i), i === 4 ? 1 : i, 'Org ' + i);
    await deny(0, 'enroll', addr(1), 3, 'Second role');
  });
  await t.test(
    'only a manufacturer may issue, with valid dates, quantity and identifier',
    async () => {
      await deny(3, 'register', ...reg());
      await deny(5, 'register', ...reg());
      await deny(1, 'register', ...reg(id, 41));
      await deny(1, 'register', ...reg('BAD#ID'));
      await deny(1, 'register', id, 'Demo', 0, ts - 1, 1);
      await run(1, 'register', ...reg());
      await deny(4, 'register', ...reg());
      await run(1, 'register', ...reg('OTHER', 2));
    },
  );
  await t.test('serialized IDs reconcile with contract and unknown IDs are absent', async () => {
    const state = await readState(chain);
    assert.equal(state.packs.length, 12);
    assert.equal((await inspect(chain, state, 'LOT-51-010')).holder, addr(1));
    assert.equal(await inspect(chain, state, 'MISSING'), null);
  });
  await t.test('blocks skipped, non-holder, duplicate and mixed lot offers', async () => {
    await deny(1, 'offer', id, ids, addr(3));
    await deny(4, 'offer', id, ids, addr(2));
    await deny(1, 'offer', id, [...one, ...one], addr(2));
    await deny(1, 'offer', id, [...one, 'OTHER-001'], addr(2));
  });
  await t.test('offer keeps sender custody until intended recipient accepts', async () => {
    await run(1, 'offer', id, ids, addr(2));
    await deny(1, 'offer', id, one, addr(2));
    await deny(3, 'accept', id, one);
    const p = await inspect(chain, await readState(chain), one[0]);
    assert.equal(p.holder, addr(1));
    assert.equal(p.pending, addr(2));
  });
  await t.test('partial receipt, replay rejection and sender cancellation', async () => {
    await run(2, 'accept', id, one);
    await deny(2, 'accept', id, one);
    await deny(2, 'cancel', id, [ids[1]]);
    await run(1, 'cancel', id, [ids[1]]);
    await deny(2, 'accept', id, [ids[1]]);
    await run(2, 'offer', id, one, addr(3));
    await run(3, 'accept', id, one);
    assert.equal((await inspect(chain, await readState(chain), one[0])).holder, addr(3));
  });
  await t.test(
    'maker recall locks every holder and outstanding shipment, isolating other batches',
    async () => {
      await run(1, 'offer', id, [ids[1]], addr(2));
      await deny(4, 'recall', id, 'test');
      const receipt = await run(1, 'recall', id, 'Seal defect');
      await deny(1, 'recall', id, 'again');
      await deny(2, 'accept', id, [ids[1]]);
      await deny(1, 'offer', id, ['LOT-51-003'], addr(2));
      const state = await readState(chain);
      assert.equal(state.events[0].hash, receipt.hash);
      for (const p of state.packs)
        assert.equal((await inspect(chain, state, p.id)).recalled, p.batch === id);
    },
  );
  await t.test('EVM clock rolls past expiry and prevents pending receipt', async () => {
    await run(1, 'offer', 'OTHER', ['OTHER-001'], addr(2));
    await rpc.send('evm_increaseTime', [3700]);
    await rpc.send('evm_mine', []);
    await deny(2, 'accept', 'OTHER', ['OTHER-001']);
    assert.equal((await inspect(chain, await readState(chain), 'OTHER-001')).expired, true);
  });
});
