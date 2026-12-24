import { useEffect, useState } from 'react';
import { DEFAULT_CONFIG, WallpaperConfig } from './types/wallpaper';
import { randomiseConfig } from './data/presets';
import { decodeConfigFromUrl, syncUrlWithConfig } from './lib/urlState';
import { Header } from './components/Header';
import { GalleryView } from './components/GalleryView';
import { EditorView } from './components/EditorView';

type Theme = 'dark' | 'light';
type View = 'home' | 'editor';

function getInitialTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  const stored = window.localStorage.getItem('wallpaper-theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return 'dark';
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [initialUrlConfig] = useState<WallpaperConfig | null>(() => decodeConfigFromUrl());
  const [view, setView] = useState<View>(initialUrlConfig ? 'editor' : 'home');
  const [config, setConfig] = useState<WallpaperConfig>(
    () => initialUrlConfig ?? { ...DEFAULT_CONFIG }
  );
  const [copiedLink, setCopiedLink] = useState(false);

  // Sync Tailwind v4 `.dark` class and preference
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('wallpaper-theme', theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  // Keep URL share state synced while editing
  useEffect(() => {
    if (view === 'editor') {
      const timer = window.setTimeout(() => {
        syncUrlWithConfig(config);
      }, 120);
      return () => window.clearTimeout(timer);
    }
    syncUrlWithConfig(null);
  }, [view, config]);

  const handleSelectPreset = (presetConfig: WallpaperConfig) => {
    setConfig({ ...presetConfig });
    setView('editor');
  };

  const handleChangeConfig = (patch: Partial<WallpaperConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleRandomise = () => {
    setConfig((prev) => randomiseConfig(prev));
  };

  const handleReset = () => {
    setConfig({
      ...DEFAULT_CONFIG,
      width: config.width,
      height: config.height,
    });
  };

  const handleCopyLink = async () => {
    syncUrlWithConfig(config);
    const shareUrl = window.location.href;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('input');
        input.value = shareUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div
      className={`flex min-h-dvh flex-col bg-[#f4f4f2] text-[#18181b] transition-colors duration-200 dark:bg-[#0d0e10] dark:text-[#eceef2] ${
        view === 'editor' ? 'lg:h-dvh lg:overflow-hidden' : ''
      }`}
    >
      <Header
        view={view}
        theme={theme}
        copiedLink={copiedLink}
        onNavigateHome={() => setView('home')}
        onOpenEditor={() => setView('editor')}
        onToggleTheme={handleToggleTheme}
        onCopyLink={handleCopyLink}
      />

      {view === 'home' ? (
        <GalleryView onSelectPreset={handleSelectPreset} />
      ) : (
        <EditorView
          config={config}
          onChange={handleChangeConfig}
          onRandomise={handleRandomise}
          onReset={handleReset}
        />
      )}
    </div>
  );
}
