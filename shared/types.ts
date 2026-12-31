// What the server tells the browser. One snapshot holds everything one person is allowed to see.

import type { Text, Words } from './text.ts';

/** none: the workflow has no such step. wait: not reached yet. */
export type StepState = 'none' | 'wait' | 'run' | 'ok' | 'skip' | 'bad';
export type RunState = 'queued' | 'waiting' | 'running' | 'ok' | 'bad' | 'cancelled';
export type PullStatus = 'ci' | 'cifail' | 'review' | 'fix' | 'merge';

export interface Pull {
  n: number;
  title: string;
  from: string;
  base: string;
  url: string;
  status: PullStatus;
  /** 2 or more once changes were requested and new commits came in. */
  round: number;
  hasCi: boolean;
}

export interface Run {
  /** `deploy:<run id>` or `ci:<commit>`: several CI workflows on one commit count as one. */
  key: string;
  kind: 'deploy' | 'ci';
  attempt: number;
  state: RunState;
  ref: string;
  url: string;
  actor: string;
  at: string;
  /** Deploys: where it goes, if known. */
  target: string;
  /** Deploys: nothing is uploaded, only the link moves. */
  linkOnly: boolean;
  /** Deploys: the five stations of the line. CI: the four lamps of the tower. */
  steps: StepState[];
  /** CI: the open pull request the commit belongs to. */
  pr: number | null;
}

export interface Repo {
  id: number;
  name: string;
  full: string;
  /** Stable colour of the robot. */
  slot: number;
  /** First data from GitHub has arrived. */
  ready: boolean;
  canDeploy: boolean;
  pulls: Pull[];
  runs: Run[];
  issues: number[];
  error: Text;
}

export interface Person {
  login: string;
  /** Desk number, or -1 when all desks are taken. */
  seat: number;
  say: Text;
}

export interface LogLine {
  id: number;
  at: string;
  name: string;
  text: Words;
  bad: boolean;
}

export interface Snapshot {
  me: string;
  people: Person[];
  repos: Repo[];
  log: LogLine[];
  demo: boolean;
  /** Cards can be read from Jira. */
  jira: boolean;
}

// ---- the log of a deploy

/** stop: cancelled while it ran. */
export interface LogStep { n: number; name: string; state: Exclude<StepState, 'none'> | 'stop'; from: string | null; to: string | null }
export interface RunLog {
  state: RunState;
  url: string;
  /** The server's clock, for how long the current step has been running. */
  now: string;
  jobs: { id: number; name: string; steps: LogStep[] }[];
}
/** What one finished step wrote. `cut`: only the end is here. */
export interface StepLog { lines: ['' | 'cmd' | 'bad' | 'warn', string][]; cut: boolean }

// ---- new issues

/** An issue that does not exist yet: a card written out, or empty. */
export interface IssueDraft {
  /** Empty when there is no card. */
  key: string;
  title: string;
  body: string;
  /** Anyone can read the repository. */
  open: boolean;
  /** Issues made from this card before. */
  same: { n: number; url: string }[];
}

// ---- order sheet

export type InputType = 'choice' | 'boolean' | 'text';
export interface OrderInput {
  key: string;
  label: string;
  type: InputType;
  options: string[];
  def: string;
  required: boolean;
}
/** A station of the line and the conditions of the steps that belong to it. An empty string means the step always runs. */
export interface OrderStation {
  k: number;
  when: string[];
}
export interface OrderWorkflow {
  id: number;
  name: string;
  inputs: OrderInput[];
  stations: OrderStation[];
}
export interface OrderForm {
  ref: string;
  branches: string[];
  tags: string[];
  workflows: OrderWorkflow[];
}
export type OrderValues = Record<string, string>;
