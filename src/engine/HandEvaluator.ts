import type { Card } from './types';
import { Hand } from 'pokersolver';

export class HandEvaluator {
  /**
   * Convierte nuestra interfaz de carta al formato que entiende pokersolver (ej. "Ah", "Td", "2c")
   */
  static getCardString(card: Card): string {
    let rankStr = card.rank.toString();
    if (card.rank === 10) rankStr = 'T';
    if (card.rank === 11) rankStr = 'J';
    if (card.rank === 12) rankStr = 'Q';
    if (card.rank === 13) rankStr = 'K';
    if (card.rank === 14) rankStr = 'A';

    const suitStr = card.suit.charAt(0).toLowerCase();
    return `${rankStr}${suitStr}`;
  }

  static evaluate(holeCards: Card[], communityCards: Card[]): any {
    const allCards = [...holeCards, ...communityCards].map(this.getCardString);
    return Hand.solve(allCards);
  }

  static determineWinners(playerHands: { playerId: string; handObj: any }[]): string[] {
    const hands = playerHands.map((ph) => ph.handObj);
    const winners = Hand.winners(hands);
    
    // Devolver los IDs de los ganadores comparando el objeto ganador con la lista original
    return playerHands
      .filter((ph) => winners.includes(ph.handObj))
      .map((ph) => ph.playerId);
  }
}
