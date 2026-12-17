/** El logo, igual en todas las pantallas: "Karaoke" dorado y "Ruleta" como sello rosa. */
export function Brand({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-[0.22em] font-display font-black leading-none tracking-tight ${className}`}>
      <span className="title-gold">Karaoke</span>
      <span className="stamp stamp-pink text-[0.92em]">Ruleta</span>
      <span className="ml-[0.15em] self-start rounded-full bg-cyan px-[0.55em] py-[0.2em] font-sans text-[max(0.24em,0.6rem)] font-bold tracking-normal text-stage">
        Beta
      </span>
    </span>
  );
}
