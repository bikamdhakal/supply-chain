/**
 * SupplyChainMVP.test.ts
 * Run: npx hardhat test
 */
import { expect }         from 'chai';
import { ethers }         from 'hardhat';
import { ContractFactory, Signer } from 'ethers';

describe('SupplyChainMVP', () => {
  let sc: any;
  let owner: Signer, farmer: Signer, distributor: Signer, auditor: Signer, stranger: Signer;
  let farmerActorId: string, productId: string;

  const ZERO32 = ethers.ZeroHash;

  beforeEach(async () => {
    [owner, farmer, distributor, auditor, stranger] = await ethers.getSigners();
    const F = await ethers.getContractFactory('SupplyChainMVP');
    sc = await F.deploy();
    await sc.waitForDeployment();
  });

  // ── helper ────────────────────────────────────────────────────
  async function registerAndVerify(signer: Signer, name: string, role: number) {
    const tx = await sc.connect(signer).registerActor(name, 'Kathmandu', role);
    const receipt = await tx.wait();
    const iface = sc.interface;
    const log = receipt.logs
      .map((l: any) => { try { return iface.parseLog(l); } catch { return null; } })
      .find((l: any) => l?.name === 'ActorRegistered');
    const actorId: string = log.args.actorId;
    await sc.connect(owner).verifyActor(actorId);
    return actorId;
  }

  async function createProduct(signer: Signer) {
    const tx = await sc.connect(signer).createProduct(
      'Jumla Apple', 0, 'Jumla', 100, 'kg', ZERO32,
    );
    const receipt = await tx.wait();
    const log = receipt.logs
      .map((l: any) => { try { return sc.interface.parseLog(l); } catch { return null; } })
      .find((l: any) => l?.name === 'ProductCreated');
    return log.args.productId as string;
  }

  // ── Actor tests ───────────────────────────────────────────────
  describe('Actor management', () => {
    it('registers an actor and emits ActorRegistered', async () => {
      await expect(sc.connect(farmer).registerActor('Ram', 'Jumla', 0))
        .to.emit(sc, 'ActorRegistered');
    });

    it('prevents duplicate registration', async () => {
      await sc.connect(farmer).registerActor('Ram', 'Jumla', 0);
      await expect(sc.connect(farmer).registerActor('Ram', 'Jumla', 0))
        .to.be.revertedWith('SC: already registered');
    });

    it('owner can verify an actor', async () => {
      farmerActorId = await registerAndVerify(farmer, 'Ram', 0);
      const actor = await sc.actors(farmerActorId);
      expect(actor.isVerified).to.equal(true);
    });

    it('non-owner cannot verify', async () => {
      const tx = await sc.connect(farmer).registerActor('Ram', 'Jumla', 0);
      const receipt = await tx.wait();
      const log = receipt.logs
        .map((l: any) => { try { return sc.interface.parseLog(l); } catch { return null; } })
        .find((l: any) => l?.name === 'ActorRegistered');
      await expect(sc.connect(stranger).verifyActor(log.args.actorId))
        .to.be.revertedWith('SC: not owner');
    });
  });

  // ── Product tests ─────────────────────────────────────────────
  describe('Product creation', () => {
    beforeEach(async () => {
      farmerActorId = await registerAndVerify(farmer, 'Ram', 0); // FARMER
    });

    it('farmer creates product and auto-checkpoints HARVESTED', async () => {
      productId = await createProduct(farmer);
      const product = await sc.products(productId);
      expect(product.name).to.equal('Jumla Apple');

      const history = await sc.getProductHistory(productId);
      expect(history.length).to.equal(1);
      expect(history[0].status).to.equal(0); // HARVESTED
    });

    it('distributor cannot create a product', async () => {
      await registerAndVerify(distributor, 'HT Pvt', 2); // DISTRIBUTOR
      await expect(
        sc.connect(distributor).createProduct('Apple', 0, 'Jumla', 10, 'kg', ZERO32)
      ).to.be.revertedWith('SC: only farmers/processors create products');
    });

    it('reverts on zero quantity', async () => {
      await expect(
        sc.connect(farmer).createProduct('Apple', 0, 'Jumla', 0, 'kg', ZERO32)
      ).to.be.revertedWith('SC: quantity must be > 0');
    });
  });

  // ── Checkpoint tests ──────────────────────────────────────────
  describe('Checkpoints', () => {
    beforeEach(async () => {
      farmerActorId = await registerAndVerify(farmer, 'Ram', 0);
      await registerAndVerify(distributor, 'HT Pvt', 2);
      productId = await createProduct(farmer);
    });

    it('distributor adds IN_TRANSIT checkpoint', async () => {
      await expect(
        sc.connect(distributor).addCheckpoint(productId, 2, 'Kathmandu Highway', 'Temp 4C')
      ).to.emit(sc, 'CheckpointAdded');

      const history = await sc.getProductHistory(productId);
      expect(history.length).to.equal(2);
      expect(history[1].status).to.equal(2); // IN_TRANSIT
    });

    it('unverified actor cannot add checkpoint', async () => {
      await sc.connect(stranger).registerActor('Stranger', 'Somewhere', 2);
      await expect(
        sc.connect(stranger).addCheckpoint(productId, 2, 'Somewhere', '')
      ).to.be.revertedWith('SC: not verified');
    });

    it('reverts for non-existent product', async () => {
      await expect(
        sc.connect(distributor).addCheckpoint(ZERO32, 2, 'Kathmandu', '')
      ).to.be.revertedWith('SC: product not found');
    });
  });

  // ── Certificate tests ─────────────────────────────────────────
  describe('Certificates', () => {
    let certId: string;
    const ninetyDays = () => Math.floor(Date.now() / 1000) + 90 * 24 * 60 * 60;

    beforeEach(async () => {
      farmerActorId = await registerAndVerify(farmer,  'Ram',  0); // FARMER
      await          registerAndVerify(auditor, 'DFTQC', 5);       // AUDITOR
      productId = await createProduct(farmer);
    });

    it('auditor issues a certificate', async () => {
      const tx = await sc.connect(auditor).issueCertificate(
        productId, 1, ninetyDays(), ZERO32
      );
      await expect(tx).to.emit(sc, 'CertificateIssued');

      const receipt = await tx.wait();
      const log = receipt.logs
        .map((l: any) => { try { return sc.interface.parseLog(l); } catch { return null; } })
        .find((l: any) => l?.name === 'CertificateIssued');
      certId = log.args.certId;

      expect(await sc.isCertificateValid(certId)).to.equal(true);
    });

    it('non-auditor cannot issue certificate', async () => {
      await expect(
        sc.connect(farmer).issueCertificate(productId, 1, ninetyDays(), ZERO32)
      ).to.be.revertedWith('SC: wrong role');
    });

    it('issuer can revoke a certificate', async () => {
      const tx = await sc.connect(auditor).issueCertificate(
        productId, 1, ninetyDays(), ZERO32
      );
      const receipt = await tx.wait();
      const log = receipt.logs
        .map((l: any) => { try { return sc.interface.parseLog(l); } catch { return null; } })
        .find((l: any) => l?.name === 'CertificateIssued');
      certId = log.args.certId;

      await sc.connect(auditor).revokeCertificate(certId);
      expect(await sc.isCertificateValid(certId)).to.equal(false);
    });
  });
});
