// Verificar cero exacto sin confundir precios diminutos con cero.
export function isExactZeroPrice(price: unknown): boolean {
  if (typeof price === 'number') {
    return Number.isFinite(price) && price === 0;
  }

  return (
    typeof price === 'string' &&
    /^[+-]?(?:0+(?:\.0*)?|\.0+)(?:[eE][+-]?\d+)?$/.test(price.trim()) &&
    Number(price) === 0
  );
}
