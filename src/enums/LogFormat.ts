/** How a console channel writes one record: machine-readable JSON, or a 5W line for a terminal. */
export enum LogFormat {
  Json = "json",
  Pretty = "pretty",
}
