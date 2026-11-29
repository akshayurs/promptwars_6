/** Source of the current instant; injected so time-dependent code stays deterministic in tests. */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();
