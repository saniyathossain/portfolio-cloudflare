import { LogFormat } from "../../../enums/LogFormat";
import type { LogLevel } from "../../../enums/LogLevel";
import { isAtLeast, isAtMost } from "../../../lib/logLevel";
import { formatLogLine } from "../../../lib/logLine";
import type { LogRecord } from "../../../types/LogRecord";
import type { LogChannel } from "../LogChannel";

export type ConsoleStream = "stdout" | "stderr";

export interface ConsoleSink {
  log(line: string): void;
  error(line: string): void;
}

/** Writes one record to stdout or stderr: JSON for Workers Logs, or the readable 5W line (`LOG_FORMAT=pretty`). */
export class ConsoleChannel implements LogChannel {
  constructor(
    readonly name: string,
    private readonly stream: ConsoleStream,
    private readonly minimumLevel: LogLevel,
    private readonly maximumLevel: LogLevel | undefined,
    private readonly sink: ConsoleSink = console,
    private readonly format: LogFormat = LogFormat.Json,
  ) {}

  accepts(level: LogLevel): boolean {
    if (!isAtLeast(level, this.minimumLevel)) return false;
    return this.maximumLevel === undefined || isAtMost(level, this.maximumLevel);
  }

  write(record: LogRecord): Promise<void> {
    const line =
      this.format === LogFormat.Pretty ? formatLogLine(record) : JSON.stringify({ channel: this.name, ...record });
    if (this.stream === "stderr") this.sink.error(line);
    else this.sink.log(line);
    return Promise.resolve();
  }
}
