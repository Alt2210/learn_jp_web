import { lazy, Suspense, type ComponentProps } from 'react';
const Game = lazy(() => import('./Game'));

export default function GameScreen(props: ComponentProps<typeof Game>) {
  return (
    <Suspense fallback={<div className="f-loading">Loading...</div>}>
      <Game {...props} />
    </Suspense>
  );
}
