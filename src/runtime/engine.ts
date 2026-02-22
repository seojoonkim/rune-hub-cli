import { RunContext, StepDef, StepResult } from './types.js';
import { collectTemplateDependencies, resolveTemplates } from '../utils/template.js';
import { getServiceForSkill, createSkill } from '../skills/index.js';
import { AuthStore } from './types.js';

interface RunOptions {
  verbose?: boolean;
  onLevelStart?: (levelIndex: number, stepIds: string[]) => void;
  onStepComplete?: (result: StepResult) => void;
}

interface RunResult {
  levels: string[][];
  results: Record<string, StepResult>;
}

function normalizeDepends(step: StepDef, stepIds: Set<string>): string[] {
  const dependencies = new Set<string>();

  if (Array.isArray(step.dependsOn)) {
    for (const dep of step.dependsOn) {
      if (stepIds.has(dep)) {
        dependencies.add(dep);
      }
    }
  }

  const templatedDeps = collectTemplateDependencies(step.inputs);
  for (const dep of templatedDeps) {
    if (stepIds.has(dep)) {
      dependencies.add(dep);
    }
  }

  return [...dependencies];
}

export function buildLevels(steps: StepDef[]): string[][] {
  const indegree = new Map<string, number>();
  const reverse = new Map<string, Set<string>>();
  const stepIds = new Set(steps.map((step) => step.id));

  for (const step of steps) {
    indegree.set(step.id, 0);
    reverse.set(step.id, new Set());
  }

  for (const step of steps) {
    const dependencies = normalizeDepends(step, stepIds);
    indegree.set(step.id, dependencies.length);
    for (const dep of dependencies) {
      reverse.get(dep)?.add(step.id);
    }
  }

  const q: string[] = [];
  for (const [stepId, degree] of indegree.entries()) {
    if (degree === 0) q.push(stepId);
  }

  const levels: string[][] = [];
  const visited = new Set<string>();
  while (q.length > 0) {
    const current = [...q];
    q.length = 0;
    for (const id of current) {
      if (visited.has(id)) continue;
      visited.add(id);
      for (const next of reverse.get(id) ?? []) {
        const nextDegree = (indegree.get(next) ?? 0) - 1;
        indegree.set(next, nextDegree);
        if (nextDegree === 0) q.push(next);
      }
    }
    levels.push(current);
  }

  if (visited.size !== steps.length) {
    throw new Error('Cyclic or missing dependencies detected in rune DAG.');
  }

  return levels;
}

export async function runSteps(
  steps: StepDef[],
  auth: AuthStore,
  variables: Record<string, string>,
  options: RunOptions = {},
): Promise<RunResult> {
  const levels = buildLevels(steps);
  const results: Record<string, StepResult> = {};

  for (let levelIndex = 0; levelIndex < levels.length; levelIndex++) {
    const level = levels[levelIndex];
    options.onLevelStart?.(levelIndex + 1, level);

    const tasks = level.map(async (stepId) => {
      const step = steps.find((s) => s.id === stepId);
      if (!step) {
        return {
          stepId,
          status: 'error' as const,
          output: {},
          durationMs: 0,
          error: `Step definition not found: ${stepId}`,
        };
      }

      const context: RunContext = {
        auth,
        results,
        variables,
      };

      const allDependencyIds = normalizeDepends(step, new Set(steps.map((s) => s.id)));
      const failedDependency = allDependencyIds.some(
        (dep) => !results[dep] || results[dep].status !== 'success',
      );

      if (failedDependency) {
        return {
          stepId,
          status: 'skipped' as const,
          output: {},
          durationMs: 0,
          error: 'Skipped due to dependency failure',
        };
      }

      const resolvedInputs = resolveTemplates(step.inputs as Record<string, any>, context);
      const startedAt = Date.now();

      try {
        const skill = createSkill(step.skill);
        const service = getServiceForSkill(step.skill);
        const creds = auth[service] || {};
        skill.validateAuth(creds);

        const output = await skill.execute(step.action, resolvedInputs as Record<string, any>, creds);
        const durationMs = Date.now() - startedAt;

        return {
          stepId,
          status: 'success',
          output,
          durationMs,
        };
      } catch (error: any) {
        return {
          stepId,
          status: 'error',
          output: {},
          durationMs: Date.now() - startedAt,
          error: error?.message || String(error),
        };
      }
    });

    const settled = await Promise.allSettled(tasks);

    for (const item of settled) {
      if (item.status === 'fulfilled') {
        const result = item.value as StepResult;
        results[result.stepId] = result;
        options.onStepComplete?.(result);
      } else {
        throw new Error('Unexpected promise error while scheduling step.');
      }
    }
  }

  return {
    levels,
    results,
  };
}
