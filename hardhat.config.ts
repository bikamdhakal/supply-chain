import { HardhatUserConfig } from 'hardhat/config';
import '@nomicfoundation/hardhat-toolbox';
import * as dotenv from 'dotenv';
dotenv.config();

const config: HardhatUserConfig = {
  solidity: {
    version: '0.8.20',
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    quorum_local: {
      url:      process.env.RPC_URL || 'http://localhost:8545',
      accounts: [process.env.OWNER_KEY, process.env.FARMER_KEY, process.env.DISTRIBUTOR_KEY, process.env.AUDITOR_KEY].filter(Boolean) as string[],
      gasPrice: 0,
      gas:      4_700_000,
    },
    quorum_prod: {
      url:      process.env.PROD_RPC_URL || '',
      accounts: [process.env.OWNER_KEY].filter(Boolean) as string[],
      gasPrice: 0,
      gas:      4_700_000,
    },
  },
};

export default config;
