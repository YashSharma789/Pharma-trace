import { BrowserProvider, ContractFactory, formatEther } from 'ethers';
const el = (id) => document.getElementById(id);
const message = (s) => (el('status').textContent = s);
let account,
  network,
  busy = false;
function reset() {
  if (busy) return;
  account = null;
  el('review').hidden = true;
  el('confirm').checked = false;
}
el('chain').oninput = reset;
for (const event of ['accountsChanged', 'chainChanged']) window.ethereum?.on?.(event, reset);
async function wallet() {
  if (!window.ethereum) throw Error('Open in a browser with an EVM wallet such as MetaMask.');
  const p = new BrowserProvider(window.ethereum);
  const id = Number((await p.getNetwork()).chainId);
  if (!Number.isSafeInteger(id) || id < 2 || id !== Number(el('chain').value))
    throw Error('Check the test chain ID and switch networks in your wallet.');
  const signer = await p.getSigner();
  return { signer, id, p };
}
el('connect').onclick = async () => {
  reset();
  try {
    const { signer, id, p } = await wallet();
    const balance = await p.getBalance(signer.address);
    account = signer.address;
    network = id;
    el('account').textContent = account;
    el('network').textContent =
      'Chain ' + id + ' · Balance ' + formatEther(balance) + ' native units (18 decimals)';
    el('review').hidden = false;
    message(
      balance === 0n
        ? 'Add test gas before deploying.'
        : 'Review the address and chain before signing.',
    );
  } catch (e) {
    message(e.shortMessage || e.message);
  }
};
el('deploy').onclick = async () => {
  if (!account || !el('confirm').checked) return message('Confirm the network first.');
  let hash;
  busy = true;
  for (const key of ['deploy', 'chain', 'connect']) el(key).disabled = true;
  try {
    const { signer, id } = await wallet();
    if (signer.address !== account || network !== id)
      throw Error('Wallet changed. Check the account again.');
    const { abi, bytecode } = await (await fetch('/artifact')).json();
    message('Review contract creation in your wallet.');
    const contract = await new ContractFactory(abi, bytecode, signer).deploy();
    const tx = contract.deploymentTransaction();
    hash = tx.hash;
    message('Waiting for receipt ' + hash);
    const receipt = await tx.wait();
    if ((await contract.owner()) !== account) throw Error('Administrator mismatch');
    const config = JSON.stringify({
      address: contract.target,
      start: receipt.blockNumber,
      chainId: id,
    });
    el('settings').textContent = config;
    el('save').href = URL.createObjectURL(new Blob([config], { type: 'application/json' }));
    el('result').hidden = false;
    message('Confirmed · ' + hash);
  } catch (e) {
    message(
      (e.shortMessage || e.message) +
        (hash ? ' · Check this transaction before retrying ' + hash : ''),
    );
  } finally {
    busy = false;
    if (!hash) for (const key of ['deploy', 'chain', 'connect']) el(key).disabled = false;
  }
};
