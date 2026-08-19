import { useEffect, useRef } from 'react';
import type { CardDefinition } from '../../shared/types.ts';
import { bootReelGame, ReelScene, type ReelApi } from './reel-runtime.ts';

export type { ReelApi } from './reel-runtime.ts';

export function ReelHost({
  cards,
  allowedModifierIds = [],
  onReady,
}: {
  cards: CardDefinition[];
  allowedModifierIds?: readonly string[];
  onReady: (api: ReelApi) => void;
}) {
  const parentRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ReelScene | null>(null);
  const onReadyRef = useRef(onReady);
  const cardsRef = useRef(cards);
  const modifierIdsRef = useRef(allowedModifierIds);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    cardsRef.current = cards;
    sceneRef.current?.setCards(cards);
  }, [cards]);

  useEffect(() => {
    modifierIdsRef.current = allowedModifierIds;
    sceneRef.current?.setAllowedModifierIds(allowedModifierIds);
  }, [allowedModifierIds]);

  useEffect(() => {
    const parent = parentRef.current;
    if (!parent) {
      return;
    }
    const scene = new ReelScene();
    sceneRef.current = scene;
    const game = bootReelGame(parent, scene, (api) => {
      scene.setCards(cardsRef.current);
      scene.setAllowedModifierIds(modifierIdsRef.current);
      onReadyRef.current(api);
    });
    return () => {
      game.destroy(true);
      sceneRef.current = null;
    };
  }, []);

  return <div className="canvas-host" ref={parentRef} />;
}
