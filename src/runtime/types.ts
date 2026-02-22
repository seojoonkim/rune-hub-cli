export interface RuneManifest {
  name: string;
  version: string;
  description: string;
  steps: StepDef[];
}

export interface StepDef {
  id: string;
  skill: string;
  action: string;
  inputs: Record<string, string>;
  dependsOn?: string[];
}

export interface StepResult {
  stepId: string;
  status: 'success' | 'error' | 'skipped';
  output: Record<string, any>;
  durationMs: number;
  error?: string;
}

export interface RunContext {
  auth: Record<string, any>;
  results: Record<string, StepResult>;
  variables: Record<string, string>;
}

export interface AuthStore {
  [service: string]: Record<string, any>;
}
