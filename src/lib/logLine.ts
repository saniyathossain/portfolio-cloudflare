/** The 5 W's of one event (docs/aidlc/54 §6), shared by the Worker's readable log format and the browser console. */
export interface LogLineFields {
  readonly timestamp: string;
  readonly level: string;
  readonly actor: string;
  readonly event: string;
  readonly location: string;
  readonly reason: string;
  readonly requestId?: string;
  readonly context?: Readonly<Record<string, unknown>>;
  readonly exception?: { readonly name: string; readonly message: string; readonly stack?: string };
}

const LEVEL_WIDTH = 5;
const EMPTY = "-";

function quoted(value: string): string {
  if (value === "") return EMPTY;
  return /[\s"=]/.test(value) ? JSON.stringify(value) : value;
}

/** `[when] LEVEL who=… what=… where=… why=… ref=…`, then the context and the exception on their own indented lines. */
export function formatLogLine(fields: LogLineFields): string {
  const pairs = [
    ["who", fields.actor],
    ["what", fields.event],
    ["where", fields.location],
    ["why", fields.reason],
    ...(fields.requestId ? [["ref", fields.requestId]] : []),
  ].map(([label = "", value = ""]) => `${label}=${quoted(value)}`);
  const lines = [`[${fields.timestamp}] ${fields.level.toUpperCase().padEnd(LEVEL_WIDTH)} ${pairs.join(" ")}`];
  if (fields.context && Object.keys(fields.context).length > 0) {
    lines.push(`  context ${JSON.stringify(fields.context)}`);
  }
  const { exception } = fields;
  if (exception) lines.push(`  ${exception.stack ?? `${exception.name}: ${exception.message}`}`);
  return lines.join("\n");
}
