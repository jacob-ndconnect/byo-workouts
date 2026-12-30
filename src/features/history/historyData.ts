import { historyFields, formatSetHistoryLine, formatHistoryDate } from "@/core/logic/history";
import { measuresFromParsed, parseLogFormValues, setToFormValues } from "@/core/logic/logForm";
import type { WeightUnit } from "@/core/logic/units";
import { deviceTimeZone, isIsoUtc, nowIso } from "@/core/time";
import type { Repository } from "@/data/repository";

function weightUnitFromRepoRows(rows: { weight_unit: WeightUnit }[]): WeightUnit {
  return rows[0]?.weight_unit === "kg" ? "kg" : "lb";
}

export type HistoryEntry = {
  id: string;
  loggedAt: string;
  exerciseName: string;
  valuesDisplay: string;
  dateLabel: string;
};

export async function listHistoryEntries(
  repo: Repository,
  timeZone = deviceTimeZone(),
): Promise<HistoryEntry[]> {
  const [sets, exercises, defaults] = await Promise.all([
    repo.list("sets"),
    repo.list("exercises"),
    repo.list("defaults"),
  ]);
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const weightUnit = weightUnitFromRepoRows(defaults);

  return sets.map((set) => {
    const exercise = exerciseById.get(set.exercise_id) ?? null;
    return {
      id: set.id,
      loggedAt: set.logged_at,
      exerciseName: exercise?.name ?? "Unknown",
      valuesDisplay: formatSetHistoryLine(exercise, set, weightUnit),
      dateLabel: formatHistoryDate(set.logged_at, timeZone),
    };
  });
}

export type LoggedSetEditor = {
  exerciseName: string;
  fields: string[];
  values: Record<string, string>;
  loggedAt: Date;
  weightUnit: WeightUnit;
};

export async function getLoggedSetEditor(
  repo: Repository,
  setId: string,
): Promise<LoggedSetEditor | null> {
  const set = await repo.get("sets", setId);
  if (!set) return null;
  const [exercise, defaults] = await Promise.all([
    repo.get("exercises", set.exercise_id),
    repo.list("defaults"),
  ]);
  const fields = historyFields(exercise, set.tracking_mode);
  const weightUnit = weightUnitFromRepoRows(defaults);
  return {
    exerciseName: exercise?.name ?? "Unknown",
    fields,
    values: setToFormValues(fields, set, weightUnit),
    loggedAt: new Date(set.logged_at),
    weightUnit,
  };
}

export async function updateLoggedSet(
  repo: Repository,
  input: {
    setId: string;
    rawValues: Record<string, string>;
    loggedAt: Date;
    weightUnit: WeightUnit;
  },
): Promise<void> {
  const set = await repo.get("sets", input.setId);
  if (!set) throw new Error("Set not found");
  const exercise = await repo.get("exercises", set.exercise_id);

  const fields = historyFields(exercise, set.tracking_mode);
  const parsed = parseLogFormValues(fields, input.rawValues);
  if (Object.keys(parsed).length === 0) {
    throw new Error("Enter at least one value");
  }

  const loggedAt = nowIso(input.loggedAt);
  if (!isIsoUtc(loggedAt)) {
    throw new Error("Enter a valid date and time");
  }

  const measures = measuresFromParsed(set.tracking_mode, parsed, input.weightUnit);
  await repo.update("sets", input.setId, {
    ...measures,
    logged_at: loggedAt,
  });
}
