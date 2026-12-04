import { Link } from 'react-router-dom';
import { LineChart, PiggyBank, Receipt, ShieldCheck, Upload } from 'lucide-react';
import Logo from '../components/Logo.jsx';

const FEATURES = [
  { icon: LineChart, title: 'Clear dashboards', body: 'Income, spending and savings calculated from your own transactions.' },
  { icon: PiggyBank, title: 'Budgets and goals', body: 'Set category limits and get warned before you overspend.' },
  { icon: Receipt, title: 'Transaction tracking', body: 'Add, search and filter transactions, and see where your money goes.' },
  { icon: Upload, title: 'CSV import', body: 'Bring in bank statements with validation and duplicate detection.' },
  { icon: ShieldCheck, title: 'Private by design', body: 'Your data is only ever visible to you.' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-ink-950 via-ink-900 to-ink-900">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-2 text-sm">
          <Link to="/login" className="rounded-lg px-3 py-2 text-slate-300 hover:text-white">Sign in</Link>
          <Link to="/register" className="rounded-lg bg-accent px-4 py-2 font-semibold text-ink-950 hover:opacity-90">Get started</Link>
        </nav>
      </header>

      <section className="mx-auto max-w-4xl px-4 pb-16 pt-14 text-center sm:px-8 sm:pt-24">
        <p className="mx-auto mb-5 w-fit rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
          Personal finance tracker
        </p>
        <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white sm:text-6xl">
          Understand your money, <span className="text-accent">not just track it.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base text-slate-400 sm:text-lg">
          FinSight turns your transactions into clear dashboards, budgets and savings goals, with plain-language insights calculated from your own records.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/register" className="rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-ink-950 hover:opacity-90">Create free account</Link>
          <Link to="/login" className="rounded-lg border border-white/10 px-6 py-3 text-sm font-medium text-white hover:bg-white/5">Sign in</Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-20 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <div key={title} className="card p-5">
            <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-ink-700 text-accent">
              <Icon size={20} aria-hidden="true" />
            </span>
            <h3 className="font-semibold text-white">{title}</h3>
            <p className="mt-1 text-sm text-slate-400">{body}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-white/5 py-6 text-center text-xs text-slate-500">
        FinSight is a portfolio project. It does not provide professional financial, investment or tax advice.
      </footer>
    </div>
  );
}
