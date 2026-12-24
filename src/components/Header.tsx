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
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-8 border-b border-black/15 bg-white px-5 transition-colors duration-150 dark:border-white/15 dark:bg-black sm:px-7">
      <button
        type="button"
        onClick={onNavigateHome}
        className="whitespace-nowrap shrink-0 text-[15px] font-medium tracking-[0.02em] text-black transition-opacity hover:opacity-55 focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-black dark:text-white dark:focus-visible:outline-white"
      >
        Wallpaper
      </button>

      <div className="flex items-center gap-0 shrink-0">
        {view === 'editor' ? (
          <>
            <button
              type="button"
              onClick={onNavigateHome}
              className="whitespace-nowrap shrink-0 h-8 border border-transparent px-3.5 text-[12px] font-medium tracking-[0.02em] text-black/65 transition-colors hover:border-black hover:bg-black hover:text-white focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-black dark:text-white/65 dark:hover:border-white dark:hover:bg-white dark:hover:text-black dark:focus-visible:outline-white"
            >
              Gallery
            </button>
            <button
              type="button"
              onClick={onCopyLink}
              className="ml-2 inline-flex h-8 whitespace-nowrap shrink-0 items-center gap-1.5 border border-black/25 bg-white px-3.5 text-[12px] font-medium tracking-[0.02em] text-black transition-colors hover:border-black hover:bg-black hover:text-white focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-black dark:border-white/25 dark:bg-black dark:text-white dark:hover:border-white dark:hover:bg-white dark:hover:text-black dark:focus-visible:outline-white"
              aria-label="Copy link"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span className="hidden sm:inline">Copy link</span>
                </>
              )}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onOpenEditor}
            className="whitespace-nowrap shrink-0 h-8 border border-black/25 bg-white px-3.5 text-[12px] font-medium tracking-[0.02em] text-black transition-colors hover:border-black hover:bg-black hover:text-white focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-black dark:border-white/25 dark:bg-black dark:text-white dark:hover:border-white dark:hover:bg-white dark:hover:text-black dark:focus-visible:outline-white"
          >
            Editor
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="ml-2 inline-flex h-8 w-8 shrink-0 items-center justify-center border border-black/25 bg-white text-black transition-colors hover:border-black hover:bg-black hover:text-white focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-black dark:border-white/25 dark:bg-black dark:text-white dark:hover:border-white dark:hover:bg-white dark:hover:text-black dark:focus-visible:outline-white"
        >
          {theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5" strokeWidth={1.75} />
          ) : (
            <Moon className="h-3.5 w-3.5" strokeWidth={1.75} />
          )}
        </button>
      </div>
    </header>
  );
}
