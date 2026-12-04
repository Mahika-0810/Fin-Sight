export default function FormField({ label, name, type = 'text', value, onChange, error, autoComplete, placeholder, onBlur }) {
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-slate-300">{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${name}-error` : undefined}
        className={`w-full rounded-lg border bg-ink-900 px-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none transition-colors focus:border-accent ${error ? 'border-danger' : 'border-white/10'}`}
      />
      {error && <p id={`${name}-error`} className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
