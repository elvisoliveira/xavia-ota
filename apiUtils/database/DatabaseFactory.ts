import { DatabaseInterface } from './DatabaseInterface';
import { PostgresDatabase } from './LocalDatabase';

export enum Tables {
  RELEASES = 'releases',
  RELEASES_TRACKING = 'releases_tracking',
}

export class DatabaseFactory {
  private static instance: DatabaseInterface;

  static getDatabase(): DatabaseInterface {
    // Supabase driver removed on purpose — needs the service-role key in the
    // container and goes through PostgREST; the plain pg driver is the one we run.
    if (process.env.DB_TYPE === 'postgres') {
      DatabaseFactory.instance = new PostgresDatabase();
    } else {
      throw new Error('Unsupported database type');
    }
    return DatabaseFactory.instance;
  }
}
