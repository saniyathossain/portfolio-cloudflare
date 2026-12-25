import { SecurityEventName } from "../../enums/SecurityEventName";
import { HttpStatus } from "../../enums/HttpStatus";
import { hasControlCharacter } from "../support/controlCharacters";
import type { SecurityConfig } from "../../types/SecurityConfig";

const GUARD_STATUS = {
  methodNotAllowed: HttpStatus.MethodNotAllowed,
  uriTooLong: HttpStatus.UriTooLong,
  badRequest: HttpStatus.BadRequest,
  notFound: HttpStatus.NotFound,
} as const;

export type GuardVerdict =
  | { readonly allowed: true }
  | {
      readonly allowed: false;
      readonly status: HttpStatus;
      readonly event: SecurityEventName;
      /** Human-readable cause for the log record only; never sent to the visitor. */
      readonly reason: string;
    };

const ALLOWED: GuardVerdict = { allowed: true };
const API_PREFIX = "/api/";

function reject(status: HttpStatus, event: SecurityEventName, reason: string): GuardVerdict {
  return { allowed: false, status, event, reason };
}

/** Decodes the path once; undefined when it is not valid percent-encoding (itself a bad-request signal). */
function decodePath(path: string): string | undefined {
  try {
    return decodeURIComponent(path);
  } catch {
    return undefined;
  }
}

export interface RequestGuard {
  inspect(request: Request): GuardVerdict;
}

/** Refuses paths that are malformed or try to climb out of the site root. Undefined when the path is clean. */
function inspectPath(decodedPath: string | undefined): GuardVerdict | undefined {
  if (decodedPath === undefined) {
    return reject(GUARD_STATUS.badRequest, SecurityEventName.BadEncoding, "path is not valid percent-encoding");
  }
  if (hasControlCharacter(decodedPath)) {
    return reject(GUARD_STATUS.badRequest, SecurityEventName.ControlCharacters, "control character in path");
  }
  if (decodedPath.includes("\\") || decodedPath.split("/").includes("..")) {
    return reject(GUARD_STATUS.badRequest, SecurityEventName.PathTraversal, "traversal sequence in path");
  }
  return undefined;
}

/** Cheap, pure first line of defence: runs before any asset-store or KV work, so abusive traffic costs almost nothing. */
export function createRequestGuard(config: SecurityConfig): RequestGuard {
  const blockedPatterns = config.blockedPathPatterns.map((source) => new RegExp(source));
  const allowedMethods: readonly string[] = config.allowedMethods;

  function inspectProbe(path: string): GuardVerdict | undefined {
    const probe = blockedPatterns.find((pattern) => pattern.test(path.toLowerCase()));
    return probe && reject(GUARD_STATUS.notFound, SecurityEventName.ScannerProbe, `matched ${probe.source}`);
  }

  return {
    inspect(request) {
      const { pathname } = new URL(request.url);
      if (!pathname.startsWith(API_PREFIX) && !allowedMethods.includes(request.method)) {
        const reason = `${request.method} is not served on static paths`;
        return reject(GUARD_STATUS.methodNotAllowed, SecurityEventName.MethodBlocked, reason);
      }
      if (request.url.length > config.limits.maxUrlLength) {
        return reject(GUARD_STATUS.uriTooLong, SecurityEventName.UrlTooLong, `url length ${request.url.length}`);
      }
      const decodedPath = decodePath(pathname);
      return inspectPath(decodedPath) ?? inspectProbe(decodedPath ?? "") ?? ALLOWED;
    },
  };
}
