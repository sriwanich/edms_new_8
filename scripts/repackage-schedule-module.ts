import 'dotenv/config';
import { buildAndDetachModulePackage } from '../src/services/edmsModuleManager.ts';

async function main() {
  const result = await buildAndDetachModulePackage('schedule', {
    detach: false,
    savePackageFile: true,
    actor: 'repackage-script',
  });
  console.log(
    JSON.stringify(
      {
        ok: true,
        filename: result.filename,
        packagePath: result.packagePath,
        bytes: result.zipBuffer.length,
        sha256: result.sha256,
        stats: result.stats,
        attachmentsCount: result.attachmentsCount,
        detached: result.detached,
      },
      null,
      2
    )
  );
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed to repackage schedule module:', err);
  process.exit(1);
});
