/** `necro` — the Necromancer command line. */

import { resolve } from 'node:path';
import { Command } from 'commander';
import pc from 'picocolors';
import { NECROMANCER_VERSION, drift, isGitHubUrl, readStoredSoul, resolveTarget, runAutopsy, writeExhumation } from '@necromancer/core';
import { exitCode, formatAutopsy, formatDrift } from './format.js';


const program = new Command();
program.name('necro').description('Bring dead code back to life, the Kiro way.').version(NECROMANCER_VERSION);

program
  .command('autopsy')
  .description('Diagnose why a repo no longer runs (local path or GitHub URL).')
  .argument('<target>', 'path or https://github.com/<owner>/<repo>')
  .option('--json', 'print the autopsy as JSON')
  .action(async (target: string, opts: { json?: boolean }) => {
    const a = runAutopsy(await resolveTarget(target));
    console.log(opts.json ? JSON.stringify(a, null, 2) : formatAutopsy(a));
  });

program
  .command('exhume')
  .description('Write Kiro specs, steering, hooks, death certificate and soul into the repo.')
  .argument('<target>', 'path or https://github.com/<owner>/<repo>')
  .option('--out <dir>', 'output folder (required for GitHub URLs)')
  .option('--force', 'overwrite existing files')
  .action(async (target: string, opts: { out?: string; force?: boolean }) => {
    const remote = isGitHubUrl(target);
    if (remote && !opts.out) {
      console.error(pc.red('A GitHub target needs --out <dir> (the source is downloaded there too).'));
      process.exitCode = 64;
      return;
    }
    const outDir = resolve(opts.out ?? target);
    const r = writeExhumation(await resolveTarget(target), outDir, { force: opts.force, includeSource: remote });
    if (r.sourceWritten) console.log(pc.dim(`Dug up ${r.sourceWritten} source file(s) into ${outDir}`));
    for (const p of r.written) console.log(`${pc.yellow('✦')} ${p}`);
    for (const p of r.skipped) console.log(pc.dim(`  skipped (exists, use --force): ${p}`));
    console.log(pc.bold(`\nIt is ready to live. Open ${outDir} in Kiro and run .kiro/specs/resurrection/tasks.md`));
  });

program
  .command('drift')
  .description('Check the legacy contract (soul) and fatal rules. Exit 0 alive, 1 drifting, 2 relapsed.')
  .argument('[path]', 'repo folder containing necromancer.soul.json', '.')
  .option('--json', 'print the drift as JSON')
  .option('--quiet', 'print only the status line')
  .action(async (path: string, opts: { json?: boolean; quiet?: boolean }) => {
    const root = resolve(path);
    const d = drift(readStoredSoul(root), await resolveTarget(root));
    if (opts.json) console.log(JSON.stringify(d, null, 2));
    else if (opts.quiet) console.log(d.status);
    else console.log(formatDrift(d));
    process.exitCode = exitCode(d);
  });

program.parseAsync().catch((err: unknown) => {
  console.error(pc.red(`✝ ${err instanceof Error ? err.message : String(err)}`));
  process.exitCode = 70;
});
