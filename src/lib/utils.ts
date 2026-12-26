export type ClassValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ClassValue[]
  | Record<string, boolean | null | undefined>;

function append(out: string[], value: ClassValue) {
  if (!value) return;
  if (typeof value === "string" || typeof value === "number") {
    out.push(String(value));
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) append(out, item);
    return;
  }
  if (typeof value === "object") {
    for (const [key, active] of Object.entries(value)) {
      if (active) out.push(key);
    }
  }
}

export function cn(...inputs: ClassValue[]): string {
  const out: string[] = [];
  for (const input of inputs) append(out, input);
  return out.join(" ");
}
