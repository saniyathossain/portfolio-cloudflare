import type { EnvVar } from "../../enums/EnvVar";
import type { WorkerEnvironment } from "../types/WorkerEnvironment";

/** A text variable or secret, or undefined when it is unset or not text (bindings share the same object). */
export function environmentText(environment: WorkerEnvironment, variable: EnvVar): string | undefined {
  const value = environment[variable];
  return typeof value === "string" ? value : undefined;
}
