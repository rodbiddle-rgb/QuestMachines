import type { ReactNode } from 'react';
import type { PublicQuestConfig } from '../../shared/types.ts';
import { playerFacingRuleLines } from './rules-copy.ts';

export function RulesOverlay({
  config,
  onClose,
}: {
  config: PublicQuestConfig;
  onClose: () => void;
}): ReactNode {
  const counts = [3, 4, 5] as const;
  return (
    <div className="overlay" role="dialog">
      <div className="parchment panel">
        <h2>{config.metadata.name} — Rules</h2>
        <p>{config.metadata.shortFlavour}</p>
        <ul className="rules-list">
          {playerFacingRuleLines(config).map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <table>
          <thead>
            <tr>
              <th>Card</th>
              {counts.map((count) => (
                <th key={count}>{count}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {config.cards
              .filter((card) => config.paytable[card.id])
              .map((card) => (
                <tr key={card.id}>
                  <td>{card.name}</td>
                  {counts.map((count) => (
                    <td key={count}>{config.paytable[card.id]?.[count] ?? '—'}</td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
        <button className="btn" type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
