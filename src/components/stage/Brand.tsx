/** El logo, igual en todas las pantallas: "Karaoke" dorado y "Ruleta" como sello rosa. */
export function Brand({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-[0.22em] font-display font-black leading-none tracking-tight ${className}`}>
      <span className="title-gold">Karaoke</span>
      <span className="stamp stamp-pink text-[0.92em]">Ruleta</span>
    </span>
  );
}
