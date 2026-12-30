import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/** Counts the commits, so it goes up by itself with everything that is published. Builds of anything but main say so. */
function version(): { name: string; date: string; playground: boolean } {
  try {
    // Without the whole history the number would be wrong.
    if (git('rev-parse', '--is-shallow-repository') === 'true') return { name: 'unknown', date: '', playground: false };
    const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
    const changed = git('status', '--porcelain', '--untracked-files=no') !== '';
    return { name: git('rev-list', '--count', 'HEAD') + (branch === 'main' ? '' : ` ${branch}`) + (changed ? ' changed' : ''), date: git('log', '-1', '--format=%cs'), playground: branch === 'playground' || process.env.PLAYGROUND === 'yes' };
  } catch {
    return { name: 'unknown', date: '', playground: false };
  }
}

export default defineConfig({
  define: { __VERSION__: JSON.stringify(version()) },
  plugins: [viteSingleFile()],
});
