import React from 'react';
import type { Player as PlayerType } from '../engine/GameEngine';
import { Card } from './Card';

interface PlayerProps {
  player: PlayerType;
  position: 'bottom' | 'top' | 'left' | 'right';
  isDealer: boolean;
  isActiveTurn: boolean;
  isGameOver: boolean;
}

const renderChipsStack = (bet: number) => {
  const count = Math.min(6, Math.max(1, Math.ceil(bet / 10)));
  const chips = [];
  for (let i = 0; i < count; i++) {
    const chipColor = i % 3 === 0 ? 'red' : (i % 3 === 1 ? 'blue' : 'black');
    chips.push(
      <div 
        key={i} 
        className={`poker-chip ${chipColor}`} 
        style={{ transform: `translateY(-${i * 3}px)` }} 
      />
    );
  }
  return (
    <div className="chips-stack-wrapper">
      <div className="chips-visual-stack">
        {chips}
      </div>
      <span className="chips-value">${bet}</span>
    </div>
  );
};

export const PlayerArea: React.FC<PlayerProps> = ({ player, position, isDealer, isActiveTurn, isGameOver }) => {
  const showCards = !player.isBot || player.status === 'out' || isGameOver;
  const isFolded = player.status === 'folded';
  const isOut = player.status === 'out';

  return (
    <div className={`player-container player-${position} ${isActiveTurn ? 'active-turn' : ''} ${isFolded ? 'folded' : ''} ${isOut ? 'out-of-play' : ''}`}>
      
      {/* Speech Bubble */}
      {player.actionMessage && !isOut && (
        <div className="speech-bubble">
          {player.actionMessage}
        </div>
      )}

      <div className="player-avatar-container">
        <div className="player-avatar">
          {isOut ? '💀' : (player.mood || '👤')}
        </div>
        {isDealer && <div className="dealer-button">D</div>}
      </div>

      <div className="player-cards">
        {player.cards.length > 0 && !isOut ? (
          <>
            <Card card={player.cards[0]} hidden={!showCards} />
            <Card card={player.cards[1]} hidden={!showCards} />
          </>
        ) : (
          <div className="card-placeholder-empty" />
        )}
      </div>

      <div className="player-info">
        <div className="player-name">{player.name}</div>
        <div className="player-chips">${player.chips}</div>
        <div className="player-action-badge">
          {isOut ? (
            <span className="badge badge-out">Eliminado</span>
          ) : isFolded ? (
            <span className="badge badge-folded">Folded</span>
          ) : player.status === 'all-in' ? (
            <span className="badge badge-allin">All-In</span>
          ) : (
            <span className="badge badge-active">Activo</span>
          )}
        </div>
      </div>
      
      {player.currentBet > 0 && !isOut && (
        <div className="current-bet">
          {renderChipsStack(player.currentBet)}
        </div>
      )}
    </div>
  );
};

