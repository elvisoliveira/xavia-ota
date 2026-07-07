import AdmZip from 'adm-zip';
import { NextApiRequest, NextApiResponse } from 'next';

import { DatabaseFactory } from '../../apiUtils/database/DatabaseFactory';
import { HashHelper } from '../../apiUtils/helpers/HashHelper';
import { ZipHelper } from '../../apiUtils/helpers/ZipHelper';
import { StorageFactory } from '../../apiUtils/storage/StorageFactory';

export default async function rollbackHandler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const { path, runtimeVersion, commitHash, commitMessage } = req.body;

  if (!path) {
    res.status(400).json({ error: 'Missing path' });
    return;
  }

  if (!runtimeVersion) {
    res.status(400).json({ error: 'Missing runtimeVersion' });
    return;
  }

  if (!commitHash) {
    res.status(400).json({ error: 'Missing commitHash' });
    return;
  }

  try {
    const storage = StorageFactory.getStorage();

    // Compact UTC stamp (YYYYMMDDHHmmss) — release zips sort by filename.
    const timestamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
    const newPath = `updates/${runtimeVersion}/${timestamp}.zip`;

    // A byte-identical copy re-serves the same expo update id (SHA-256 of
    // metadata.json), and expo-updates clients dedupe by id: a client that
    // already ran the target update keeps its original commitTime and the
    // launcher never picks it again — the rollback downloads forever but
    // never applies. Injecting a nonce into metadata.json forces a fresh id,
    // so every client treats the rollback as a brand-new update.
    const zipBuffer = await storage.downloadFile(path);
    const zip = new AdmZip(zipBuffer);
    const metadataBuffer = await ZipHelper.getFileFromZip(zip, 'metadata.json');
    const metadata = JSON.parse(metadataBuffer.toString('utf-8'));
    metadata.rollbackNonce = timestamp;
    const newMetadataBuffer = Buffer.from(JSON.stringify(metadata));
    zip.updateFile('metadata.json', newMetadataBuffer);

    // Record the new update id, same as upload.ts does.
    const updateHash = HashHelper.createHash(newMetadataBuffer, 'sha256', 'hex');
    const updateId = HashHelper.convertSHA256HashToUUID(updateHash);

    await storage.uploadFile(newPath, zip.toBuffer());

    await DatabaseFactory.getDatabase().createRelease({
      path: newPath,
      runtimeVersion,
      timestamp: new Date().toISOString(),
      commitHash,
      commitMessage,
      updateId,
    });

    res.status(200).json({ success: true, newPath });
  } catch (error) {
    console.error('Rollback error:', error);
    res.status(500).json({ error: 'Rollback failed' });
  }
}
