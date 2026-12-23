import fs from 'node:fs';
import solc from 'solc';

export function compile() {
  const input = {
    language: 'Solidity',
    sources: {
      'PharmaTrace.sol': { content: fs.readFileSync('contracts/PharmaTrace.sol', 'utf8') },
    },
    settings: {
      evmVersion: 'shanghai',
      optimizer: { enabled: true, runs: 200 },
      outputSelection: {
        '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] },
      },
    },
  };
  const result = JSON.parse(
    solc.compile(JSON.stringify(input), {
      import: (file) => ({ contents: fs.readFileSync('node_modules/' + file, 'utf8') }),
    }),
  );
  for (const msg of result.errors || [])
    if (msg.severity === 'error') throw Error(msg.formattedMessage);
  const { abi, evm } = result.contracts['PharmaTrace.sol'].PharmaTrace;
  return { abi, runtime: '0x' + evm.deployedBytecode.object, bytecode: '0x' + evm.bytecode.object };
}
