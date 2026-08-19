import { useState, type ReactNode } from 'react';
import type { GameService } from '../../game-service/contract.ts';
import { MONEYLENDER_ADVANCE } from '../../shared/types.ts';

export function MoneylenderOverlay({
  service,
  adventurerId,
  requestIdFactory,
  onClose,
}: {
  service: GameService;
  adventurerId: string;
  requestIdFactory: () => string;
  onClose: () => void;
}): ReactNode {
  const [message, setMessage] = useState<string | null>(null);

  async function borrow(): Promise<void> {
    const result = await service.advanceFromMoneylender(adventurerId, requestIdFactory());
    setMessage(`The Moneylender slides ${MONEYLENDER_ADVANCE} GP across the table. Purse: ${result.gpBalance} GP.`);
  }

  return (
    <div className="overlay" role="dialog">
      <div className="parchment panel">
        <h2>Shady Moneylender</h2>
        <p>No debt. No questions. An advance is never recorded as Quest winnings.</p>
        <div className="row">
          <button className="btn primary" type="button" onClick={() => void borrow()}>
            Take {MONEYLENDER_ADVANCE} GP
          </button>
          <button className="btn" type="button" onClick={onClose}>
            Leave
          </button>
        </div>
        {message ? <p>{message}</p> : null}
      </div>
    </div>
  );
}
