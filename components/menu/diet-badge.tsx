import type { DietType } from "@/types/database";

export function DietBadge({
  diet,
  showLabel = false,
}: {
  diet: DietType;
  showLabel?: boolean;
}) {
  const config: Record<
    DietType,
    { label: string; border: string; fill: string; shape: "dot" | "triangle" }
  > = {
    veg: {
      label: "Veg",
      border: "border-emerald-600",
      fill: "bg-emerald-600",
      shape: "dot",
    },
    vegan: {
      label: "Vegan",
      border: "border-teal-600",
      fill: "bg-teal-600",
      shape: "dot",
    },
    egg: {
      label: "Egg",
      border: "border-amber-500",
      fill: "bg-amber-500",
      shape: "dot",
    },
    non_veg: {
      label: "Non-Veg",
      border: "border-rose-600",
      fill: "bg-rose-600",
      shape: "triangle",
    },
  };

  const c = config[diet] ?? config.veg;

  return (
    <span
      className="inline-flex items-center gap-1.5"
      title={c.label}
      aria-label={c.label}
    >
      <span
        className={`inline-flex h-4 w-4 items-center justify-center rounded-[3px] border-[1.5px] ${c.border} bg-white dark:bg-zinc-950 shrink-0`}
      >
        {c.shape === "dot" ? (
          <span className={`h-2 w-2 rounded-full ${c.fill}`} />
        ) : (
          <span
            className="h-0 w-0 border-x-[4px] border-x-transparent border-b-[7px] border-b-rose-600"
            aria-hidden="true"
          />
        )}
      </span>
      {showLabel && (
        <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
          {c.label}
        </span>
      )}
    </span>
  );
}
