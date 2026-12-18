import type { User } from 'firebase/auth';
import type { NavView } from '../types/cafe';

interface HeaderProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  savedCount: number;
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Header({
  activeView,
  onSelectView,
  savedCount,
  user,
  authReady,
  onSignIn,
  onSignOut,
}: HeaderProps) {
  const navItems: Array<{ id: NavView; label: string }> = [
    { id: 'explore', label: 'Explore' },
    { id: 'saved', label: savedCount > 0 ? `Saved (${savedCount})` : 'Saved' },
    { id: 'community', label: 'Reviews' },
  ];

  return (
    <header className="h-15 shrink-0 bg-white border-b border-[#E6E2DC] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-8 z-30">
      {/* Zone 1: Single-element brand wordmark */}
      <button
        type="button"
        onClick={() => onSelectView('explore')}
        className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#1A1816] whitespace-nowrap shrink-0 cursor-pointer"
      >
        Third Place
      </button>

      {/* Zone 2: Clean single-line text navigation */}
      <nav aria-label="Primary navigation" className="h-full flex items-center gap-3.5 sm:gap-6">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`h-full flex items-center border-b-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#1B4332] text-[#1A1816]'
                  : 'border-transparent text-[#5C5750] hover:text-[#1A1816]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center gap-2 shrink-0">
        {!authReady ? (
          <div className="w-16 sm:w-20 h-9 rounded-lg bg-[#F2F0EC]" aria-hidden="true" />
        ) : user ? (
          <button
            type="button"
            onClick={onSignOut}
            title={`Signed in as ${user.displayName || user.email || 'user'}`}
            className="px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs font-medium text-[#1A1816] border border-[#D4CFC6] rounded-lg hover:bg-[#F2F0EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign Out
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs font-medium text-white bg-[#1B4332] rounded-lg hover:bg-[#143325] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign In
          </button>
        )}
      </div>
    </header>
  );
}
