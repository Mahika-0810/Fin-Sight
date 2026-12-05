import { Outlet } from 'react-router-dom';
import Logo from '../components/Logo.jsx';

/** Centered card layout for login and registration. */
export default function AuthLayout() {
  return (
    <div className="flex min-h-screen min-h-[100dvh] flex-col items-center justify-center bg-gradient-to-b from-ink-950 to-ink-900 px-4 py-10">
      <div className="mb-8"><Logo /></div>
      <div className="card w-full max-w-md p-6 sm:p-8">
        <Outlet />
      </div>
    </div>
  );
}
