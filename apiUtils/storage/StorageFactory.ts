import { LocalStorage } from './LocalStorage';
import { StorageInterface } from './StorageInterface';
import { getLogger } from '../logger';

const logger = getLogger('StorageFactory');

export class StorageFactory {
  private static instance: StorageInterface;

  static getStorage(): StorageInterface {
    if (!StorageFactory.instance) {
      const storageType = process.env.BLOB_STORAGE_TYPE;
      // Cloud drivers (S3/GCS/Supabase) removed on purpose — this fork runs
      // local storage only, and each driver dragged in a heavyweight SDK
      // (supply-chain surface inside the container that signs updates).
      if (storageType === 'local') {
        StorageFactory.instance = new LocalStorage();
      } else {
        logger.error('Unsupported storage type', { storageType });
        throw new Error('Unsupported storage type');
      }
    }
    return StorageFactory.instance;
  }
}
