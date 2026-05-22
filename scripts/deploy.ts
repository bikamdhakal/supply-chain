/**
 * deploy.ts
 * Run: npx hardhat run scripts/deploy.ts --network quorum_local
 */
import { ethers } from 'hardhat';
import * as fs from 'fs';
import * as path from 'path';

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log('Deploying SupplyChainMVP...');
  console.log('Deployer address :', deployer.address);
  console.log('Account balance  :', (await deployer.provider.getBalance(deployer.address)).toString());

  const Factory = await ethers.getContractFactory('SupplyChainMVP');
  const contract = await Factory.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log('\n✅ SupplyChainMVP deployed to:', address);

  // Persist the address so interact.ts can read it
  const out = {
    address,
    deployer: deployer.address,
    network: (await ethers.provider.getNetwork()).name,
    deployedAt: new Date().toISOString(),
  };

  const outPath = path.join(__dirname, '..', 'deployed.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log('Deployment info saved to deployed.json\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
