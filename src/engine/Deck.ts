import type { Card, Suit, Rank } from './types';

export class Deck {
  private cards: Card[] = [];

  constructor() {
    this.reset();
    this.shuffle();
  }

  reset() {
    this.cards = [];
    const suits: Suit[] = ['hearts', 'diamonds', 'clubs', 'spades'];
    for (const suit of suits) {
      for (let r = 2; r <= 14; r++) {
        this.cards.push({ suit, rank: r as Rank });
      }
    }
  }

  shuffle() {
    for (let i = this.cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
    }
  }

  draw(): Card {
    const card = this.cards.pop();
    if (!card) throw new Error("Deck is empty");
    return card;
  }
}
