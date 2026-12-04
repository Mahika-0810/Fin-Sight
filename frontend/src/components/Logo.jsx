import { Link } from 'react-router-dom';
import { TrendingUp } from 'lucide-react';

export default function Logo({ to = '/' }) {
  return (
    <Link to={to} className="flex items-center gap-2 text-lg font-semibold text-white">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 text-accent">
        <TrendingUp size={18} aria-hidden="true" />
      </span>
      Fin<span className="text-accent">Sight</span>
    </Link>
  );
}
