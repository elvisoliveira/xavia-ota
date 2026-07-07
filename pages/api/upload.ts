import AdmZip from 'adm-zip';
import { NextApiRequest, NextApiResponse } from 'next';

import { DatabaseFactory } from '../../apiUtils/database/DatabaseFactory';
import { HashHelper } from '../../apiUtils/helpers/HashHelper';
import { ZipHelper } from '../../apiUtils/helpers/ZipHelper';
import { StorageFactory } from '../../apiUtils/storage/StorageFactory';

export const config = {
  api: {
    bodyParser: false,
  },
};

// With bodyParser off Next applies NO request size limit — cap it ourselves.
// Bundles run tens of MB; 500 MB is far above any real update.
const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;

// The upload used to be multipart/form-data (parsed with formidable). We own
// the only client (the publish script), so the endpoint takes the raw zip as
// the request body and metadata as headers instead — one less parser between
// the internet and the box (supply-chain cut). The commit message is
// URI-encoded by the client: HTTP headers can't carry arbitrary bytes.
const header = (req: NextApiRequest, name: string): string | null => {
  const value = req.headers[name];
  return typeof value === 'string' && value.length > 0 ? value : null;
};

export default async function uploadHandler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const uploadKey = header(req, 'x-upload-key');
    const runtimeVersion = header(req, 'x-runtime-version');
    const commitHash = header(req, 'x-commit-hash');
    // Truncated to the releases.commit_message VARCHAR(255): a longer subject
    // used to throw on the INSERT — AFTER the blob was stored — 500ing the
    // publish and leaving an orphan zip (upstream hit the same, their PR #35).
    const commitMessage = decodeURIComponent(
      header(req, 'x-commit-message') ?? 'No message provided'
    ).slice(0, 255);

    // Validate headers BEFORE buffering the body — a wrong key must not make
    // the server buffer an attacker-sized upload.
    if (!uploadKey || !runtimeVersion || !commitHash) {
      res.status(400).json({ error: 'Missing upload key, file, runtime version or commit hash' });
      return;
    }

    if (process.env.UPLOAD_KEY !== uploadKey) {
      res.status(400).json({ error: 'Upload failed: wrong upload key' });
      return;
    }

    const chunks: Buffer[] = [];
    let received = 0;
    for await (const chunk of req) {
      received += (chunk as Buffer).length;
      if (received > MAX_UPLOAD_BYTES) {
        res.status(413).json({ error: 'Upload too large' });
        return;
      }
      chunks.push(chunk as Buffer);
    }
    const zipContent = Buffer.concat(chunks);

    if (zipContent.length === 0) {
      res.status(400).json({ error: 'Missing upload key, file, runtime version or commit hash' });
      return;
    }

    const storage = StorageFactory.getStorage();
    // Compact UTC stamp (YYYYMMDDHHmmss) — release zips sort by filename.
    const timestamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
    const updatePath = `updates/${runtimeVersion}`;

    const zipFolder = new AdmZip(zipContent);
    const metadataJsonFile = await ZipHelper.getFileFromZip(zipFolder, 'metadata.json');

    const updateHash = HashHelper.createHash(metadataJsonFile, 'sha256', 'hex');
    const updateId = HashHelper.convertSHA256HashToUUID(updateHash);

    const path = await storage.uploadFile(`${updatePath}/${timestamp}.zip`, zipContent);

    await DatabaseFactory.getDatabase().createRelease({
      path,
      runtimeVersion,
      timestamp: new Date().toISOString(),
      commitHash,
      commitMessage,
      updateId,
    });

    res.status(200).json({ success: true, path });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Upload failed' });
  }
}
