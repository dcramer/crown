/**
 * Which build is running: stamped by vite.config.ts at build (or dev-server start) time. About
 * shows it in full; the title screen shows the short form, so a screenshot names its build.
 */
declare const __BUILD__: { version: string; commit: string; branch: string; time: string; env: string };

export const BUILD = __BUILD__;

/** `abc1234`, or nothing outside git. */
export const shortCommit = BUILD.commit.slice(0, 7);

/** `v1.0.0 · abc1234`. */
export const buildTag = `v${BUILD.version}${shortCommit ? ` · ${shortCommit}` : ''}${BUILD.env === 'production' ? '' : ` · ${BUILD.env}`}`;

/** One line for a bug report: the build, then the browser. */
export function buildReport() {
  const when = BUILD.time.slice(0, 16).replace('T', ' ');
  return `Crown v${BUILD.version} (${shortCommit || 'no commit'}${BUILD.branch ? `, ${BUILD.branch}` : ''}, built ${when} UTC, ${BUILD.env})\n${navigator.userAgent}`;
}
