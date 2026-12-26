export function VegMark({ type }: { type?: string }) {
  const color =
    type === "nonveg"
      ? "border-red-600 text-red-600"
      : type === "egg"
        ? "border-amber-500 text-amber-500"
        : "border-emerald-600 text-emerald-600";
  const dot =
    type === "nonveg"
      ? "bg-red-600"
      : type === "egg"
        ? "bg-amber-500"
        : "bg-emerald-600";
  return (
    <span
      aria-label={type ?? "veg"}
      className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] ${color}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
    </span>
  );
}
