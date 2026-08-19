/** Integer Gold Piece. Fractional GP is forbidden. */
export type Gp = number & { readonly __brand: 'Gp' };

export function gp(n: number): Gp {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`GP must be a non-negative integer, received ${String(n)}`);
  }
  return n as Gp;
}

export function addGp(a: Gp, b: Gp): Gp {
  return gp(a + b);
}

export function subGp(a: Gp, b: Gp): Gp {
  if (a < b) {
    throw new Error(`GP underflow: ${a} - ${b}`);
  }
  return gp(a - b);
}

export function scaleGp(amount: Gp, factor: number): Gp {
  if (!Number.isInteger(factor) || factor < 0) {
    throw new Error(`GP scale factor must be a non-negative integer, received ${String(factor)}`);
  }
  return gp(amount * factor);
}

export function isGp(n: number): n is Gp {
  return Number.isInteger(n) && n >= 0;
}

export function formatGp(amount: number): string {
  return `${amount.toLocaleString('en-AU')} GP`;
}
