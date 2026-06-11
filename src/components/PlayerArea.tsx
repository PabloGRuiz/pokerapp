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

export const PlayerArea: React.FC<PlayerProps> = ({ player, position, isDealer, isActiveTurn, isGameOver }) => {
  const showCards = !player.isBot || player.status === 'out' || isGameOver;

  return (
    <div className={`player-container player-${position} ${isActiveTurn ? 'active-turn' : ''} ${player.status === 'folded' ? 'folded' : ''}`}>
      <div className="player-avatar-container">
        <div className="player-avatar">
          {player.mood || '👤'}
        </div>
        {isDealer && <div className="dealer-button">D</div>}
      </div>

      <div className="player-cards">
        {player.cards.length > 0 ? (
          <>
            <Card card={player.cards[0]} hidden={!showCards} />
            <Card card={player.cards[1]} hidden={!showCards} />
          </>
        ) : (
          <div style={{width: 70, height: 100}} />
        )}
      </div>

      <div className="player-info">
        <div className="player-name">{player.name}</div>
        <div className="player-chips">${player.chips}</div>
        <div className="player-action">{player.status}</div>
      </div>
      {player.currentBet > 0 && (
        <div className="current-bet">${player.currentBet}</div>
      )}
    </div>
  );
};
