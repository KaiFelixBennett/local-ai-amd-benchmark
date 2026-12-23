/**
 * Sicherer Index-Zugriff ohne Non-Null-Assertions: wirft deterministisch bei
 * ungültigem Index statt implizit `undefined` weiterzureichen.
 */
export function at<T>(arr: readonly T[], index: number): T {
  const v = arr[index];
  if (v === undefined) throw new Error(`Index ${index} außerhalb (Länge ${arr.length})`);
  return v;
}
