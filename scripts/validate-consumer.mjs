import { resolve } from 'node:path';

/** Version-independent archive path, so release version bumps never touch the consumer workflow. */
export const packageArchive = '.artifacts/ridgeline-map.tgz';

/** Run every required consumer stage under the caller's existing process owner. */
export function validateConsumer(root, run) {
  const consumer = resolve(root, '.artifacts/consumer');
  run(['install', '--prefer-offline'], consumer);
  run(['build'], consumer);
  const starter = resolve(consumer, 'standalone/examples/starter');
  run(['install', '--prefer-offline'], starter);
  run(['build'], starter);
  run(['exec', 'node', 'scripts/check-package.mjs', packageArchive], root);
}
