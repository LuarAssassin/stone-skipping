export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isFiniteNumber(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value);
}

export function isNonnegativeInteger(value: unknown): value is number {
    return isFiniteNumber(value) && value >= 0 && Number.isInteger(value);
}
