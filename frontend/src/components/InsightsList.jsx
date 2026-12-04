import { AlertTriangle, CheckCircle2, Lightbulb, Sparkles } from 'lucide-react';
import EmptyState from './EmptyState.jsx';

const TONES = {
  info: { icon: Lightbulb, cls: 'text-sky-300 bg-sky-400/10' },
  warn: { icon: AlertTriangle, cls: 'text-warn bg-warn/10' },
  good: { icon: CheckCircle2, cls: 'text-accent bg-accent/10' },
};

export default function InsightsList({ insights }) {
  if (!insights.length) {
    return <EmptyState icon={Sparkles} title="No insights yet">Insights appear once you have a few transactions.</EmptyState>;
  }
  return (
    <ul className="space-y-3">
      {insights.map((i) => {
        const tone = TONES[i.tone] || TONES.info;
        const Icon = tone.icon;
        return (
          <li key={i.id} className="flex gap-3 rounded-xl bg-ink-700/50 p-3">
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone.cls}`}>
              <Icon size={16} aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-medium text-white">
                {i.title}
                {i.isEstimate && (
                  <span className="ml-2 rounded-full border border-white/10 px-1.5 py-0.5 align-middle text-[10px] font-normal uppercase tracking-wide text-slate-400" title="A projection or what-if calculation, not a recorded fact">
                    Estimate
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">{i.body}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
