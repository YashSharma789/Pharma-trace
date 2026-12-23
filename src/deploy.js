import { JsonRpcProvider, Wallet } from 'ethers';
import fs from 'node:fs';
import { deploy } from './chain.js';
const { RPC_URL, DEPLOYER_KEY, CHAIN_ID, DEPLOYMENT = 'deployment.json' } = process.env;
if (!RPC_URL || !DEPLOYER_KEY || !CHAIN_ID || fs.existsSync(DEPLOYMENT))
  throw Error('Set RPC_URL, DEPLOYER_KEY and CHAIN_ID, choose an unused DEPLOYMENT path');
const provider = new JsonRpcProvider(RPC_URL);
if (Number((await provider.getNetwork()).chainId) !== Number(CHAIN_ID))
  throw Error('Wrong network');
const config = await deploy(new Wallet(DEPLOYER_KEY, provider));
fs.writeFileSync(DEPLOYMENT, JSON.stringify(config, null, 2), { flag: 'wx' });
console.log('Deployment', config);
provider.destroy();
