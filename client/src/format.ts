// Anzeige der Kennzahlen. Gerechnet wird ungerundet (shared/metrics), gerundet nur hier.

const oneDecimal = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

export const formatSpeed = (value: number): string => integer.format(value);
export const formatAccuracy = (value: number): string => `${oneDecimal.format(value)} %`;
