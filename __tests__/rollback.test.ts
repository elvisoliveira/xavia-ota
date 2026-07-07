import AdmZip from 'adm-zip';
import { createMocks } from 'node-mocks-http';

import { DatabaseFactory } from '../apiUtils/database/DatabaseFactory';
import { StorageFactory } from '../apiUtils/storage/StorageFactory';
import rollbackHandler from '../pages/api/rollback';

jest.mock('../apiUtils/database/DatabaseFactory');
jest.mock('../apiUtils/storage/StorageFactory');

describe('Rollback API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return 405 for non-POST requests', async () => {
    const { req, res } = createMocks({ method: 'GET' });
    await rollbackHandler(req, res);
    expect(res._getStatusCode()).toBe(405);
    expect(JSON.parse(res._getData())).toMatchSnapshot();
  });

  it('should return 400 for missing required fields', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: {},
    });
    await rollbackHandler(req, res);
    expect(res._getStatusCode()).toBe(400);
    expect(JSON.parse(res._getData())).toMatchSnapshot();
  });

  it('should handle rollback successfully', async () => {
    const sourceZip = new AdmZip();
    sourceZip.addFile('metadata.json', Buffer.from(JSON.stringify({ version: 0 })));

    const mockStorage = {
      downloadFile: jest.fn().mockResolvedValue(sourceZip.toBuffer()),
      uploadFile: jest.fn().mockResolvedValue('updates/1.0.0/new.zip'),
    };

    const mockDatabase = {
      createRelease: jest.fn().mockResolvedValue(true),
    };

    (StorageFactory.getStorage as jest.Mock).mockReturnValue(mockStorage);
    (DatabaseFactory.getDatabase as jest.Mock).mockReturnValue(mockDatabase);

    // Fake timers patch the Date constructor itself — the handler uses
    // `new Date()`, which a plain Date.now mock does not reach.
    jest.useFakeTimers('modern').setSystemTime(new Date('2020-05-13T12:33:37.000Z').getTime());

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        path: 'updates/1.0.0/old.zip',
        runtimeVersion: '1.0.0',
        commitHash: 'abc123',
      },
    });

    await rollbackHandler(req, res);
    expect(res._getStatusCode()).toBe(200);
    expect(res._getData()).toMatchSnapshot();

    // The re-published zip must NOT be byte-identical to the source: the expo
    // update id is SHA-256(metadata.json), and clients dedupe by id — an
    // identical copy is never applied by clients that already ran the update.
    const uploadedBuffer = mockStorage.uploadFile.mock.calls[0][1] as Buffer;
    const uploadedMetadata = JSON.parse(
      new AdmZip(uploadedBuffer).getEntry('metadata.json')!.getData().toString('utf-8')
    );
    expect(uploadedMetadata.rollbackNonce).toBeDefined();

    // The new release row must carry the fresh update id, like upload.ts does.
    expect(mockDatabase.createRelease).toHaveBeenCalledWith(
      expect.objectContaining({ updateId: expect.any(String) })
    );
  });
});
