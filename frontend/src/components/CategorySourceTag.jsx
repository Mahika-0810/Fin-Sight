/**
 * Small tag showing HOW a category was chosen, so automatic guesses are never passed off as facts.
 *   user -> nothing (you chose it)    rule -> "auto" (keyword rule)
 * A rule fallback with no match is shown in amber as "check" (the API sets a low confidence).
 */
export default function CategorySourceTag({ source, confidence }) {
  if (!source || source === 'user') return null;
  const unsure = Number.isFinite(confidence) && confidence < 0.5;

  if (unsure) {
    return (
      <span className="ml-1.5 text-[10px] font-medium text-warn" title="No keyword matched, so this was filed under Other. Please check it.">
        check
      </span>
    );
  }
  return (
    <span className="ml-1.5 text-[10px] text-slate-500" title="Chosen automatically by keyword rules. You can change it.">
      auto
    </span>
  );
}
