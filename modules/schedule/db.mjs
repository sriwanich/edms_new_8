import fs from 'node:fs';
import path from 'node:path';

function splitSqlSimple(sqlText) {
  return String(sqlText || '')
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.replace(/^\s*--[^\r\n]*(?:\r?\n|$)/gm, '').trim())
    .filter((s) => s.length > 0);
}

export function createScheduleDb(ctx) {
  const { store, db } = ctx;
  const appRoot = ctx.appRoot || process.cwd();
  const moduleDir = ctx.moduleDir || path.join(appRoot, 'modules', 'schedule');
  const schemaPath = path.join(moduleDir, 'database', 'schema.sql');
  const migrationsPath = path.join(moduleDir, 'database', 'migrations.sql');

  const ensureSchema = async () => {
    if (!db?.isMysqlConfigured?.()) return;
    if (typeof db.openMysqlConnection === 'function') {
      let conn = null;
      try {
        conn = await db.openMysqlConnection({ bypassCircuitBreaker: true });
        await conn.query('SET FOREIGN_KEY_CHECKS = 0').catch(() => {});
        for (const sqlFile of [schemaPath, migrationsPath]) {
          if (!fs.existsSync(sqlFile)) continue;
          const stmts = splitSqlSimple(fs.readFileSync(sqlFile, 'utf8'));
          for (const stmt of stmts) {
            const upper = stmt.toUpperCase();
            if (upper.startsWith('SET NAMES') || upper.startsWith('SET FOREIGN_KEY_CHECKS')) continue;
            try {
              await conn.query(stmt);
            } catch (err) {
              const msg = String(err?.message || '');
              if (err?.errno !== 1060 && err?.errno !== 1061 && !msg.includes('Duplicate') && !msg.includes('already exists')) {
                console.warn('[ScheduleDb] schema migration note:', msg.slice(0, 160));
              }
            }
          }
        }
        await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
      } catch (err) {
        console.warn('[ScheduleDb] Ensure MySQL schema warning:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    if (typeof db.mysqlUpgradeSchema === 'function') {
      await db.mysqlUpgradeSchema(undefined, { includeScheduleTables: true }).catch(() => undefined);
    }
  };

  const exportSnapshot = () => {
    return store.exportScheduleModuleSnapshot();
  };

  const restoreDatabase = async (payload, opts = {}) => {
    const stats = store.restoreScheduleModuleData(payload || {});
    if (opts?.setupMysql !== false) {
      await ensureSchema();
    }
    return stats;
  };

  const purgeDatabase = async () => {
    store.purgeScheduleModuleData();
    if (!db?.isMysqlConfigured?.() || typeof db.openMysqlConnection !== 'function') {
      return;
    }
    const tables = [
      'official_travel_members',
      'official_travels',
      'person_leaves',
      'ceremonial_teams',
      'compact_event_additions',
      'compact_custom_tasks',
      'events',
      'event_categories',
      'dress_options',
      'chairman_options',
      'thai_holidays',
      'line_schedules',
      'line_flex_config',
      'line_reply_config',
      'line_logs',
      'line_discovered_targets',
      'user_notification_states',
      'schedule_settings',
    ];
    let conn = null;
    try {
      conn = await db.openMysqlConnection();
      await conn.query('SET FOREIGN_KEY_CHECKS = 0');
      for (const tbl of tables) {
        await conn.query(`DROP TABLE IF EXISTS \`${tbl}\``).catch(() => {});
      }
      await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    } catch (err) {
      console.warn('[ScheduleDb] MySQL purge warning:', err instanceof Error ? err.message : String(err));
    } finally {
      if (conn) await conn.end().catch(() => {});
    }
  };

  return {
    ensureSchema,
    exportSnapshot,
    restoreDatabase,
    purgeDatabase,
  };
}
