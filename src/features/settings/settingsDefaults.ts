import { FALLBACK_LOG_DEFAULTS } from "@/core/logic/logForm";
import type { WeightUnit } from "@/core/logic/units";
import type { Defaults } from "@/core/types";
import type { Repository } from "@/data/repository";

export type LogDefaults = {
  id: string | null;
  defaultSets: number;
  defaultReps: number;
  weightUnit: WeightUnit;
};

function readWeightUnit(value: unknown): WeightUnit {
  if (value === "kg" || value === "lb") return value;
  throw new Error("weight_unit must be lb or kg");
}

function parsePositiveInt(value: number, label: string): number {
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${label} must be a whole number of at least 1`);
  }
  if (value > 999) {
    throw new Error(`${label} must be 999 or less`);
  }
  return value;
}

export async function getLogDefaults(repo: Repository): Promise<LogDefaults> {
  const rows = await repo.list("defaults");
  const row = rows[0];
  if (!row) {
    return { id: null, ...FALLBACK_LOG_DEFAULTS };
  }
  return {
    id: row.id,
    defaultSets: row.default_sets,
    defaultReps: row.default_reps,
    weightUnit: row.weight_unit === "kg" ? "kg" : "lb",
  };
}

export async function saveLogDefaults(
  repo: Repository,
  input: { defaultSets: number; defaultReps: number; weightUnit: WeightUnit },
): Promise<LogDefaults> {
  const defaultSets = parsePositiveInt(input.defaultSets, "Sets");
  const defaultReps = parsePositiveInt(input.defaultReps, "Reps");
  const weightUnit = readWeightUnit(input.weightUnit);

  const rows = await repo.list("defaults");
  const existing = rows[0];

  let saved: Defaults;
  if (existing) {
    saved = await repo.update("defaults", existing.id, {
      default_sets: defaultSets,
      default_reps: defaultReps,
      weight_unit: weightUnit,
    });
  } else {
    saved = await repo.create("defaults", {
      default_sets: defaultSets,
      default_reps: defaultReps,
      weight_unit: weightUnit,
    });
  }

  return {
    id: saved.id,
    defaultSets: saved.default_sets,
    defaultReps: saved.default_reps,
    weightUnit: saved.weight_unit,
  };
}

export async function defaultsJsonText(repo: Repository): Promise<string> {
  const defaults = await getLogDefaults(repo);
  return JSON.stringify(
    {
      default_sets: defaults.defaultSets,
      default_reps: defaults.defaultReps,
      weight_unit: defaults.weightUnit,
    },
    null,
    2,
  );
}

export async function saveDefaultsFromJson(repo: Repository, jsonText: string): Promise<LogDefaults> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Invalid JSON");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Defaults JSON must be an object");
  }
  const record = parsed as Record<string, unknown>;
  const sets = Number(record.default_sets);
  const reps = Number(record.default_reps);
  const weightUnit = record.weight_unit === undefined ? "lb" : readWeightUnit(record.weight_unit);
  return saveLogDefaults(repo, { defaultSets: sets, defaultReps: reps, weightUnit });
}