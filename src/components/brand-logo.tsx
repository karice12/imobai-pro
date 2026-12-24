type BrandLogoProps = { variant?: "light" | "dark"; compact?: boolean };

export function BrandLogo({ variant = "dark", compact = false }: BrandLogoProps) {
  const textColor = variant === "light" ? "text-white" : "text-slate-950";
  const subColor = variant === "light" ? "text-white/65" : "text-slate-500";

  return (
    <span className="inline-flex items-center gap-3" aria-label="ImobAi PRO">
      <svg aria-hidden="true" viewBox="0 0 48 48" className="h-11 w-11 shrink-0">
        <path d="M5.5 22.5 24 7l18.5 15.5M11 19v21h26V19M20 40V27h8v13M16 23h.01M32 23h.01" fill="none" stroke="#D97706" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={`text-[21px] font-semibold tracking-[-0.045em] ${textColor}`}>
          ImobAi <span className="font-bold tracking-[0.04em] text-[#D97706]">PRO</span>
        </span>
        {!compact && <span className={`mt-1.5 text-[10px] font-medium tracking-[0.14em] ${subColor}`}>INTELIGÊNCIA IMOBILIÁRIA</span>}
      </span>
    </span>
  );
}
