'use client';

/** Califica de 1 a 5 estrellas; se puede cambiar el voto. */
export function StarRating({ value, onRate }: { value: number | null; onRate: (stars: number) => void }) {
  return (
    <div className="flex items-center justify-center gap-1" role="radiogroup" aria-label="Calificación">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} estrellas`}
          onClick={() => onRate(n)}
          className={`text-4xl transition-transform active:scale-90 ${value && n <= value ? 'text-amber' : 'text-white/25'}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}
