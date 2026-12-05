type OptionTileProps = {
  label: string;
  detail?: string;
  selected?: boolean;
  // "row": a full-width, left-aligned tile (services, staff), at least 72 px tall.
  // "cell": a compact centered tile: a time (at least 52 px) or, with a detail line,
  // a day chip (at least 64 x 72 px). Spec section 4.
  layout?: "row" | "cell";
  onClick: () => void;
};

export function OptionTile({ label, detail, selected, layout = "row", onClick }: OptionTileProps) {
  const colors = selected ? "border-ink bg-ink text-bg" : "border-line bg-surface text-ink";
  const shape =
    layout === "row"
      ? "min-h-18 w-full items-start px-5 py-3 text-left"
      : detail
        ? "min-h-18 min-w-16 shrink-0 items-center px-3 text-center"
        : "min-h-13 items-center px-3 text-center";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected === undefined ? undefined : selected}
      className={`flex flex-col justify-center rounded-tile border touch-manipulation active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${colors} ${shape}`}
    >
      <span className="text-large">{label}</span>
      {detail && (
        <span className={`text-body ${selected ? "text-bg" : "text-muted"}`}>{detail}</span>
      )}
    </button>
  );
}
