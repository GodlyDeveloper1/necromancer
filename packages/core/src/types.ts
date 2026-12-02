/** Type definitions for the Necromancer core. Pure types, no runtime code. */

export type Severity = 'fatal' | 'grave' | 'haunting';

export interface RepoMeta {
  name: string;
  url?: string;
  description?: string;
  firstCommit?: string;
  lastCommit?: string;
  stars?: number;
  license?: string;
  warnings: string[];
}

export interface VirtualRepo {
  files: Map<string, string>;
  meta: RepoMeta;
}

export interface Rule {
  id: string;
  severity: Severity;
  title: string;
  cure: string;
  diedOn?: string;
  /** file path filter */
  appliesTo: RegExp;
  match: (content: string, path: string) => Array<{ line: number; evidence: string }>;
}

export interface Finding {
  ruleId: string;
  severity: Severity;
  title: string;
  file: string;
  line: number;
  evidence: string;
  cure: string;
  diedOn?: string;
}

export interface Autopsy {
  meta: RepoMeta;
  findings: Finding[];
  causeOfDeath: Finding | null;
  vitality: number;
  epitaph: string;
  counts: Record<Severity, number>;
}

export interface SoulEntry {
  kind: 'jquery-plugin' | 'jquery-fn' | 'cjs' | 'esm' | 'global';
  name: string;
  file: string;
  options: Record<string, string>;
  payloads: Record<string, string[]>;
}

export interface Soul {
  version: 1;
  entries: SoulEntry[];
  dom: { classes: string[]; ids: string[] };
}

export type FileMap = Map<string, string>;

export interface Drift {
  status: 'alive' | 'drifting' | 'relapsed';
  missing: string[];
  added: string[];
  changedDefaults: Array<{ key: string; was: string; now: string }>;
  relapses: Finding[];
}
