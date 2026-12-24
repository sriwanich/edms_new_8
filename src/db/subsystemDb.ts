import { getMysqlConfigFromEnv, isMysqlConfigured } from './mysqlSync.ts';
import { store } from './store.ts';

export function getCoreMysqlStatus() {
  const mysql = store.getMysqlStatus();
  const cfg = getMysqlConfigFromEnv();
  return {
    configured: mysql.configured || isMysqlConfigured(),
    online: mysql.connected,
    databaseEnvPrefix: 'MYSQL_*',
    host: mysql.host || cfg.host || null,
    port: cfg.port || 3306,
    database: mysql.database || cfg.database || 'local_store',
    user: cfg.user || null,
    lastError: mysql.lastError || null,
    mode: mysql.connected ? 'unified_mysql' : 'local_json',
  };
}

export const getSarabanDbStatus = getCoreMysqlStatus;
