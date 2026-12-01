import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** A git answer, or undefined where there is no git (a tarball build). */
const git = (args: string) => {
  try {
    return execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || undefined;
  } catch {
    return undefined;
  }
};

export default defineConfig(({ command }) => {
  const env = process.env;
  const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8')) as { version: string };
  // which build this is, for the About dialog and the title screen's corner (src/build.ts)
  const build = {
    version: pkg.version,
    commit: env.VERCEL_GIT_COMMIT_SHA ?? git('rev-parse HEAD') ?? '',
    branch: env.VERCEL_GIT_COMMIT_REF ?? git('rev-parse --abbrev-ref HEAD') ?? '',
    time: new Date().toISOString(),
    env: env.VERCEL_ENV ?? (command === 'serve' ? 'dev' : 'local'),
  };
  return {
    define: { __BUILD__: JSON.stringify(build) },
    build: {
      chunkSizeWarningLimit: 2000,
      rollupOptions: {
        input: {
          crown: resolve(__dirname, 'index.html'),
        },
      },
    },
  };
});
