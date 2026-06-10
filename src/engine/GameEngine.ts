import type { Card } from './types';
import { Deck } from './Deck';
import { HandEvaluator } from './HandEvaluator';
import { BotAI } from './BotAI';

export type Difficulty = 'beginner' | 'amateur' | 'pro';

export interface Player {
  id: string;
  name: string;
  isBot: boolean;
  chips: number;
  cards: Card[];
  currentBet: number;
  status: 'active' | 'folded' | 'all-in' | 'out';
  mood?: string;
}

export type GamePhase = 'idle' | 'pre-flop' | 'flop' | 'turn' | 'river' | 'showdown' | 'game-over';

export class GameEngine {
  players: Player[] = [];
  deck: Deck = new Deck();
  communityCards: Card[] = [];
  pot: number = 0;
  currentBet: number = 0;
  
  dealerIndex: number = 0;
  currentPlayerIndex: number = 0;
  
  phase: GamePhase = 'idle';
  
  smallBlind: number = 2;
  bigBlind: number = 5;
  roundsPlayed: number = 0;
  turnHasActed: boolean[] = [];

  showdownResults: { winners: string[], description: string, amount: number, winningCards: Card[], winningCardStrings: string[] } | null = null;
  difficulty: Difficulty = 'beginner';

  onStateChange: (engine: GameEngine) => void = () => {};

  constructor(onStateChange?: (engine: GameEngine) => void) {
    if (onStateChange) this.onStateChange = onStateChange;
    this.initPlayers();
  }

  initPlayers() {
    this.players = [
      { id: 'p1', name: 'You', isBot: false, chips: 500, cards: [], currentBet: 0, status: 'active', mood: '😎' },
      { id: 'b1', name: 'Bot 1', isBot: true, chips: 500, cards: [], currentBet: 0, status: 'active', mood: '😐' },
      { id: 'b2', name: 'Bot 2', isBot: true, chips: 500, cards: [], currentBet: 0, status: 'active', mood: '😐' },
      { id: 'b3', name: 'Bot 3', isBot: true, chips: 500, cards: [], currentBet: 0, status: 'active', mood: '😐' }
    ];
    this.dealerIndex = Math.floor(Math.random() * 4);
    this.setDifficulty(this.difficulty);
  }

  setDifficulty(diff: Difficulty) {
    this.difficulty = diff;
    const botPrefix = diff === 'beginner' ? 'Novato' : (diff === 'amateur' ? 'Amateur' : 'Pro');
    if (this.players[1]) this.players[1].name = `${botPrefix} 1`;
    if (this.players[2]) this.players[2].name = `${botPrefix} 2`;
    if (this.players[3]) this.players[3].name = `${botPrefix} 3`;
  }

  notify() {
    this.onStateChange(this);
  }

  startHand() {
    // Check if game over
    const p1 = this.players[0];
    const botsAlive = this.players.slice(1).some(p => p.chips > 0);
    if (p1.chips <= 0 || !botsAlive) {
      this.phase = 'game-over';
      this.notify();
      return;
    }

    if (this.roundsPlayed > 0 && this.roundsPlayed % 4 === 0) {
      this.smallBlind *= 2;
      this.bigBlind *= 2;
    }
    this.roundsPlayed++;

    this.deck.reset();
    this.deck.shuffle();
    this.communityCards = [];
    this.pot = 0;
    this.currentBet = 0;
    this.phase = 'pre-flop';

    for (const p of this.players) {
      if (p.chips <= 0) {
        p.status = 'out';
      } else {
        p.status = 'active';
        p.cards = [this.deck.draw(), this.deck.draw()];
        p.currentBet = 0;
      }
    }

    this.dealerIndex = this.getNextActivePlayerIndex(this.dealerIndex);
    const sbIndex = this.getNextActivePlayerIndex(this.dealerIndex);
    const bbIndex = this.getNextActivePlayerIndex(sbIndex);
    
    this.placeBet(sbIndex, Math.min(this.smallBlind, this.players[sbIndex].chips));
    this.placeBet(bbIndex, Math.min(this.bigBlind, this.players[bbIndex].chips));
    
    this.turnHasActed = [false, false, false, false];
    this.currentPlayerIndex = this.getNextActivePlayerIndex(bbIndex);
    
    this.updateAllBotsMoods();
    this.notify();
    this.processBotTurn();
  }

  updateAllBotsMoods() {
    for (const p of this.players) {
      if (p.isBot && p.status === 'active') {
        BotAI.updateMood(this, p);
      } else if (!p.isBot) {
        p.mood = '😎';
      }
    }
  }

  placeBet(playerIndex: number, amount: number) {
    const player = this.players[playerIndex];
    player.chips -= amount;
    player.currentBet += amount;
    this.pot += amount;
    if (player.currentBet > this.currentBet) {
      this.currentBet = player.currentBet;
    }
    if (player.chips === 0) {
      player.status = 'all-in';
    }
  }

  getNextActivePlayerIndex(startIndex: number): number {
    let index = (startIndex + 1) % this.players.length;
    let iterations = 0;
    while (this.players[index].status === 'out' || this.players[index].status === 'folded' || this.players[index].status === 'all-in') {
      index = (index + 1) % this.players.length;
      iterations++;
      if (iterations > 4) return -1;
    }
    return index;
  }

  getActivePlayersCount(): number {
    return this.players.filter(p => p.status === 'active' || p.status === 'all-in').length;
  }
  
  getPlayersWhoCanAct(): number {
    return this.players.filter(p => p.status === 'active').length;
  }

  playerAction(playerId: string, action: 'fold' | 'call' | 'raise', raiseAmount: number = 0) {
    const pIndex = this.players.findIndex(p => p.id === playerId);
    if (pIndex !== this.currentPlayerIndex) return;

    const player = this.players[pIndex];
    this.turnHasActed[pIndex] = true;

    if (action === 'fold') {
      player.status = 'folded';
    } else if (action === 'call') {
      const toCall = this.currentBet - player.currentBet;
      this.placeBet(pIndex, Math.min(toCall, player.chips));
    } else if (action === 'raise') {
      const toCall = this.currentBet - player.currentBet;
      const totalAmount = toCall + raiseAmount;
      this.placeBet(pIndex, Math.min(totalAmount, player.chips));
      // Everyone else needs to act again
      for (let i = 0; i < this.players.length; i++) {
        if (i !== pIndex && this.players[i].status === 'active') {
          this.turnHasActed[i] = false;
        }
      }
    }

    if (this.getActivePlayersCount() <= 1) {
      this.endHandEarly();
      return;
    }

    this.advanceTurn();
  }

  advanceTurn() {
    let allActed = true;
    for (let i = 0; i < this.players.length; i++) {
      if (this.players[i].status === 'active' && (!this.turnHasActed[i] || this.players[i].currentBet < this.currentBet)) {
        allActed = false;
        break;
      }
    }

    if (allActed || this.getPlayersWhoCanAct() <= 1) {
      this.nextPhase();
    } else {
      this.currentPlayerIndex = this.getNextActivePlayerIndex(this.currentPlayerIndex);
      this.notify();
      this.processBotTurn();
    }
  }

  nextPhase() {
    if (this.phase === 'game-over') return;
    
    // Reset bets
    for (const p of this.players) {
      p.currentBet = 0;
    }
    this.currentBet = 0;
    this.turnHasActed = [false, false, false, false];
    
    this.currentPlayerIndex = this.getNextActivePlayerIndex(this.dealerIndex);

    if (this.phase === 'pre-flop') {
      this.phase = 'flop';
      this.communityCards = [this.deck.draw(), this.deck.draw(), this.deck.draw()];
    } else if (this.phase === 'flop') {
      this.phase = 'turn';
      this.communityCards.push(this.deck.draw());
    } else if (this.phase === 'turn') {
      this.phase = 'river';
      this.communityCards.push(this.deck.draw());
    } else if (this.phase === 'river') {
      this.phase = 'showdown';
      this.resolveShowdown();
      return;
    }

    if (this.getPlayersWhoCanAct() <= 1 && this.phase !== 'showdown') {
       // Auto deal remaining cards
       while(this.phase !== 'showdown') {
         if (this.phase === 'flop') { this.communityCards.push(this.deck.draw()); this.phase = 'turn'; }
         else if (this.phase === 'turn') { this.communityCards.push(this.deck.draw()); this.phase = 'river'; }
         else if (this.phase === 'river') { this.phase = 'showdown'; }
       }
       this.resolveShowdown();
       return;
    }

    this.updateAllBotsMoods();
    this.notify();
    this.processBotTurn();
  }

  endHandEarly() {
    const winner = this.players.find(p => p.status === 'active' || p.status === 'all-in');
    if (winner) {
      winner.chips += this.pot;
      this.showdownResults = {
        winners: [winner.id],
        description: 'Todos los demás se retiraron',
        amount: this.pot,
        winningCards: winner.cards,
        winningCardStrings: winner.cards.map(c => HandEvaluator.getCardString(c))
      };
    }
    this.pot = 0;
    this.phase = 'showdown';
    this.notify();

    setTimeout(() => {
      this.phase = 'idle';
      this.showdownResults = null;
      this.notify();
    }, 4000);
  }

  resolveShowdown() {
    const activePlayers = this.players.filter(p => p.status === 'active' || p.status === 'all-in');
    const playerHands = activePlayers.map(p => {
      const handObj = HandEvaluator.evaluate(p.cards, this.communityCards);
      return { playerId: p.id, handObj };
    });

    const winnersIds = HandEvaluator.determineWinners(playerHands);
    
    const winningHandObj = playerHands.find(ph => winnersIds.includes(ph.playerId))?.handObj;
    const description = winningHandObj ? winningHandObj.name : 'Mano';

    const splitAmount = Math.floor(this.pot / winnersIds.length);
    const winningCards: Card[] = [];
    for (const id of winnersIds) {
      const p = this.players.find(pl => pl.id === id);
      if (p) {
        p.chips += splitAmount;
        winningCards.push(...p.cards);
      }
    }
    
    const winningCardStrings: string[] = [];
    const winningHands = playerHands.filter(ph => winnersIds.includes(ph.playerId));
    winningHands.forEach(wh => {
      if (wh.handObj && wh.handObj.cards) {
        wh.handObj.cards.forEach((c: any) => winningCardStrings.push(c.toString()));
      }
    });

    this.showdownResults = {
      winners: winnersIds,
      description: description,
      amount: this.pot,
      winningCards: winningCards,
      winningCardStrings: winningCardStrings
    };

    this.pot = 0;
    this.notify();
    
    setTimeout(() => {
      this.phase = 'idle';
      this.showdownResults = null;
      this.notify();
    }, 5000);
  }

  processBotTurn() {
    if (this.phase === 'idle' || this.phase === 'showdown' || this.phase === 'game-over') return;
    const player = this.players[this.currentPlayerIndex];
    if (player && player.isBot) {
      setTimeout(() => {
        BotAI.makeDecision(this, player);
      }, 1000);
    }
  }
}
