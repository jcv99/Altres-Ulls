import { createContext, useContext, useId, useState, type ReactNode } from 'react';
import { useAccessibility } from './AccessibilityProvider.tsx';

type Guide = {
  current: string | null;
  select: (id: string) => void;
};

const GuideContext = createContext<Guide | null>(null);

export function ReadingGuide({ children }: { children: ReactNode }) {
  const [current, select] = useState<string | null>(null);
  const { preferences } = useAccessibility();
  const guide = preferences.readingGuide === 'paragraph' ? { current, select } : null;
  return <GuideContext.Provider value={guide}>{children}</GuideContext.Provider>;
}

export function GuidedParagraph({ children, className }: { children: ReactNode; className?: string }) {
  const id = useId();
  const guide = useContext(GuideContext);
  return <p className={className}
    tabIndex={guide ? 0 : undefined}
    data-guide-current={guide?.current === id ? 'true' : undefined}
    onFocus={guide ? () => guide.select(id) : undefined}
    onClick={guide ? () => guide.select(id) : undefined}
  >{children}</p>;
}
