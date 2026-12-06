/** 9900 -> "99.00". Whole-number maths on the minor units (fils): money never goes through a float. */
export function fromMinorUnits(minor: number): string {
  const abs = Math.abs(minor);
  return `${minor < 0 ? "-" : ""}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}
