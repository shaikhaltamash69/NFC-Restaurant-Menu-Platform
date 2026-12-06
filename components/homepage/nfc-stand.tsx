import { TapMenuLogo, TapRipple } from "@/components/branding/tapmenu-logo";

export function NfcStand({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none ${className}`}>
      <div className="relative">
        <div className="relative flex h-32 w-24 items-center justify-center rounded-lg border-2 border-vyapaar-gold/30 bg-gradient-to-br from-gray-800 to-gray-900 shadow-2xl">
          <div className="absolute inset-0 rounded-lg bg-vyapaar-gold/5 blur-sm" />
          <TapMenuLogo
            iconOnly
            size="lg"
            className="relative z-10 text-white drop-shadow-lg"
          />
        </div>

        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 scale-125">
          <TapRipple className="text-vyapaar-gold drop-shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
        </div>
      </div>
    </div>
  );
}
