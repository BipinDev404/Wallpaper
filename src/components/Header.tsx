import { Check, Link2, Moon, Sun } from 'lucide-react';

interface HeaderProps {
  view: 'home' | 'editor';
  theme: 'dark' | 'light';
  copiedLink: boolean;
  onNavigateHome: () => void;
  onOpenEditor: () => void;
  onToggleTheme: () => void;
  onCopyLink: () => void;
}

export function Header({
  view,
  theme,
  copiedLink,
  onNavigateHome,
  onOpenEditor,
  onToggleTheme,
  onCopyLink,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-8 border-b border-[#e2e2de] bg-[#f4f4f2]/90 px-5 backdrop-blur-md transition-colors duration-200 dark:border-[#22242a] dark:bg-[#0d0e10]/90 sm:px-7">
      <button
        type="button"
        onClick={onNavigateHome}
        className="whitespace-nowrap shrink-0 text-[16px] font-medium tracking-[-0.01em] text-[#18181b] transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current dark:text-[#f4f4f5]"
      >
        Wallpaper
      </button>

      <div className="flex items-center gap-2 shrink-0">
        {view === 'editor' ? (
          <>
            <button
              type="button"
              onClick={onNavigateHome}
              className="whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-[13px] font-medium text-[#52525b] transition-colors hover:bg-black/5 hover:text-[#18181b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current dark:text-[#a1a1aa] dark:hover:bg-white/6 dark:hover:text-[#f4f4f5]"
            >
              Gallery
            </button>
            <button
              type="button"
              onClick={onCopyLink}
              className="inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-md border border-[#d6d6d0] bg-white px-3 py-1.5 text-[13px] font-medium text-[#18181b] transition-colors hover:bg-[#fafaf8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current dark:border-[#2a2d35] dark:bg-[#16181d] dark:text-[#eceef2] dark:hover:bg-[#1d2027]"
              aria-label="Copy link"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Copy link</span>
                </>
              )}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onOpenEditor}
            className="whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-[13px] font-medium text-[#52525b] transition-colors hover:bg-black/5 hover:text-[#18181b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current dark:text-[#a1a1aa] dark:hover:bg-white/6 dark:hover:text-[#f4f4f5]"
          >
            Editor
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#52525b] transition-colors hover:bg-black/5 hover:text-[#18181b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current dark:text-[#a1a1aa] dark:hover:bg-white/6 dark:hover:text-[#f4f4f5]"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
