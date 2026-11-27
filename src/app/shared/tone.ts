/**
 * Tonos con significado, para estados y montos.
 * Las clases van completas para que Tailwind las encuentre al compilar.
 */
export type Tone = 'navy' | 'orange' | 'green' | 'blue' | 'violet' | 'amber' | 'red' | 'neutral';

/** Fondo suave + texto del tono (etiquetas, íconos, avisos). */
export const TONE_CLASSES: Record<Tone, string> = {
  navy: 'bg-tone-navy-soft text-tone-navy-ink',
  orange: 'bg-tone-orange-soft text-tone-orange-ink',
  green: 'bg-tone-green-soft text-tone-green-ink',
  blue: 'bg-tone-blue-soft text-tone-blue-ink',
  violet: 'bg-tone-violet-soft text-tone-violet-ink',
  amber: 'bg-tone-amber-soft text-tone-amber-ink',
  red: 'bg-tone-red-soft text-tone-red-ink',
  neutral: 'bg-surface-container-high text-on-surface-variant',
};

/** Solo el color del texto (montos). */
export const TONE_TEXT: Record<Tone, string> = {
  navy: 'text-tone-navy-ink',
  orange: 'text-tone-orange-ink',
  green: 'text-tone-green-ink',
  blue: 'text-tone-blue-ink',
  violet: 'text-tone-violet-ink',
  amber: 'text-tone-amber-ink',
  red: 'text-tone-red-ink',
  neutral: 'text-on-surface',
};