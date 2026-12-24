import { createScheduleDb } from './db.mjs';
import { createScheduleHelpers } from './helpers.mjs';
import { registerSchedulePublicRoutes } from './routes/publicRoutes.mjs';
import { registerScheduleApiRoutes } from './routes/apiRoutes.mjs';
import { registerScheduleAdminRoutes } from './routes/adminRoutes.mjs';
import { registerScheduleSettingsRoutes } from './routes/settingsRoutes.mjs';

export function createModule(ctx, { Router }) {
  const db = createScheduleDb(ctx);
  const helpers = createScheduleHelpers(ctx);

  const router = Router();
  router.get('/health', (_req, res) => {
    const summary = typeof ctx.getEventsSummary === 'function' ? ctx.getEventsSummary() : null;
    res.json({
      ok: true,
      moduleId: 'schedule',
      subsystem: 'schedule',
      version: '3.2.0',
      entryUrl: '/schedule',
      mobileEntryUrl: '/m_schedule',
      requiresAuth: false,
      permissionsCount: 30,
      eventsSummary: summary,
    });
  });

  const rootRouter = Router();
  registerSchedulePublicRoutes(rootRouter, ctx, helpers);
  registerScheduleApiRoutes(rootRouter, ctx, helpers);
  registerScheduleAdminRoutes(rootRouter, ctx);
  registerScheduleSettingsRoutes(rootRouter, ctx, helpers);

  return {
    router,
    rootRouter,
    databaseHooks: {
      ensureSchema: db.ensureSchema,
      exportSnapshot: db.exportSnapshot,
      restoreDatabase: db.restoreDatabase,
      purgeDatabase: db.purgeDatabase,
    },
    healthCheck: () => ({
      ok: true,
      detail: 'ระบบปฏิทินและนัดหมายงาน active (/schedule, /m_schedule public + /schedule-settings + RBAC)',
    }),
  };
}
