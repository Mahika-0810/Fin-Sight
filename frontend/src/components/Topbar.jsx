import { Bell, Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Topbar({ onMenu }) {
  const { user } = useAuth();
  const initials = user.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-white/5 bg-ink-900/80 px-4 backdrop-blur sm:px-8">
      <button onClick={onMenu} className="rounded-md p-2 text-slate-300 hover:bg-white/5 lg:hidden" aria-label="Open menu">
        <Menu size={20} />
      </button>
      <div className="hidden lg:block" />
      <div className="flex items-center gap-3">
        <button className="rounded-full p-2 text-slate-400 hover:bg-white/5 hover:text-white" aria-label="Notifications (coming in a later phase)" disabled>
          <Bell size={18} />
        </button>
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-glow/20 text-xs font-semibold text-violet-glow">
            {initials}
          </span>
          <span className="hidden text-sm font-medium text-white sm:block">{user.name}</span>
        </div>
      </div>
    </header>
  );
}
