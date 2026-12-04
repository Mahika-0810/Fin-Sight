export default function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-ink-700 text-accent">
          <Icon size={22} aria-hidden="true" />
        </div>
      )}
      <h3 className="text-base font-semibold text-white">{title}</h3>
      {children && <p className="mt-1 max-w-sm text-sm text-slate-400">{children}</p>}
    </div>
  );
}
