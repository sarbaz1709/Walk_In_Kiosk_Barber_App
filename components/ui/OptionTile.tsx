type OptionTileProps = {
  label: string;
  detail?: string;
  selected?: boolean;
  onClick: () => void;
};

// A service, staff, day or time choice (spec section 4). With a detail line it's a
// full-width, left-aligned tile (at least 72 px); without one, a compact centered
// tile for the time grid (at least 52 px).
export function OptionTile({ label, detail, selected, onClick }: OptionTileProps) {
  const colors = selected ? "border-ink bg-ink text-bg" : "border-line bg-surface text-ink";
  const shape = detail
    ? "min-h-18 w-full items-start px-5 py-3 text-left"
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
