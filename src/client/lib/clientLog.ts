import { LogLevel } from "../../enums/LogLevel";
import { formatLogLine } from "../../lib/logLine";

export interface ClientLogEntry {
  readonly actor: string;
  readonly event: string;
  readonly location: string;
  readonly reason: string;
}

/** The browser's side of the 5W format. Only real faults are written, so a healthy page keeps an empty console. */
function write(level: LogLevel.Warn | LogLevel.Error, entry: ClientLogEntry): void {
  const line = formatLogLine({ timestamp: new Date().toISOString(), level, ...entry });
  if (level === LogLevel.Error) console.error(line);
  else console.warn(line);
}

export function logClientWarning(entry: ClientLogEntry): void {
  write(LogLevel.Warn, entry);
}

export function logClientError(entry: ClientLogEntry): void {
  write(LogLevel.Error, entry);
}

export function reasonOf(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}
