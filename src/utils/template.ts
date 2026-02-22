import { RunContext, StepResult } from '../runtime/types.js';

const TEMPLATE_RE = /\$\{([^}]+)\}/g;

export function collectTemplateDependencies(value: unknown, deps = new Set<string>()): string[] {
  if (typeof value === 'string') {
    const matches = value.matchAll(TEMPLATE_RE);
    for (const match of matches) {
      const token = match[1].trim();
      const idx = token.indexOf('.output.');
      if (idx > 0) {
        deps.add(token.slice(0, idx));
      }
    }
    return [...deps];
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      for (const dep of collectTemplateDependencies(item)) {
        deps.add(dep);
      }
    }
    return [...deps];
  }

  if (value && typeof value === 'object') {
    for (const item of Object.values(value as Record<string, unknown>)) {
      for (const dep of collectTemplateDependencies(item)) {
        deps.add(dep);
      }
    }
    return [...deps];
  }

  return [...deps];
}

function resolveToken(token: string, context: RunContext): any {
  const trimmed = token.trim();

  if (trimmed.startsWith('input.')) {
    const key = trimmed.slice('input.'.length);
    return context.variables[key];
  }

  const outputIdx = trimmed.indexOf('.output.');
  if (outputIdx <= 0) {
    return undefined;
  }

  const stepId = trimmed.slice(0, outputIdx);
  const fieldPath = trimmed.slice(outputIdx + 8);
  const stepResult = context.results[stepId];

  if (!stepResult || stepResult.status !== 'success') return undefined;

  let current: any = stepResult.output;
  for (const segment of fieldPath.split('.')) {
    if (current && typeof current === 'object' && segment in current) {
      current = current[segment];
    } else {
      return undefined;
    }
  }

  return current;
}

function stringifyForTemplate(value: any): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value);
}

export function resolveTemplates<T>(value: T, context: RunContext): T {
  if (typeof value === 'string') {
    const match = [...value.matchAll(TEMPLATE_RE)];
    if (match.length === 0) return value;

    if (match.length === 1 && match[0][0] === value.trim()) {
      return resolveToken(match[0][1], context) as T;
    }

    let out = value;
    for (const tokenMatch of match) {
      out = out.replace(
        tokenMatch[0],
        stringifyForTemplate(resolveToken(tokenMatch[1], context)),
      );
    }
    return out as T;
  }

  if (Array.isArray(value)) {
    return value.map((entry) => resolveTemplates(entry, context)) as T;
  }

  if (value && typeof value === 'object') {
    const copied: Record<string, any> = {};
    for (const [key, entry] of Object.entries(value)) {
      copied[key] = resolveTemplates(entry, context);
    }
    return copied as T;
  }

  return value;
}
