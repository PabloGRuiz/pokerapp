import React from 'react';
import type { Card as CardType } from '../engine/types';

interface CardProps {
  card?: CardType;
  hidden?: boolean;
}

const getSuitSymbol = (suit: string) => {
  switch(suit) {
    case 'hearts': return '♥';
    case 'diamonds': return '♦';
    case 'clubs': return '♣';
    case 'spades': return '♠';
    default: return '';
  }
};

const getRankString = (rank: number) => {
  if (rank <= 10) return rank.toString();
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  if (rank === 14) return 'A';
  return '';
};

export const Card: React.FC<CardProps> = ({ card, hidden = false }) => {
  if (!card) {
    return <div className="card-placeholder" />;
  }

  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  const colorClass = isRed ? 'text-red' : 'text-black';
  const symbol = getSuitSymbol(card.suit);
  const rankStr = getRankString(card.rank);

  return (
    <div className={`card-3d-container ${hidden ? 'is-hidden' : 'is-revealed'}`}>
      <div className="card-3d-inner">
        {/* Card Back */}
        <div className="card-3d-back">
          <div className="card-back-pattern" />
        </div>
        
        {/* Card Front */}
        <div className={`card-3d-front playing-card ${colorClass}`}>
          <div className="card-top">
            <span>{rankStr}</span>
            <span>{symbol}</span>
          </div>
          <div className="card-center">
            {symbol}
          </div>
          <div className="card-bottom">
            <span>{rankStr}</span>
            <span>{symbol}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

