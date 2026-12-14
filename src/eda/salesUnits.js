export const SCALE = 1000000n;

// Convert a normalized decimal amount into integer units.
export function toUnits(amount) {
    const value = String(amount);
    const negative = value.startsWith("-");
    const [integer, fraction = ""] = value.replace(/^-/, "").split(".");

    if (
        !/^\d+$/.test(integer) ||
        !/^\d*$/.test(fraction) ||
        fraction.length > 6
    ) {
        throw new Error("Invalid normalized sales amount.");
    }

    const units = BigInt(integer) * SCALE + BigInt(fraction.padEnd(6, "0"));

    return negative ? -units : units;
}
