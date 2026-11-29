export type UpstreamFailure = "timeout" | "malformed" | "upstream" | "busy";

/** A dependency (the model or the air-data service) failed; routes map `code` to a status. */
export class UpstreamError extends Error {
  constructor(
    public readonly code: UpstreamFailure,
    message: string,
    public readonly upstreamStatus?: number,
  ) {
    super(message);
    this.name = "UpstreamError";
  }
}
