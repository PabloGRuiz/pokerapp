import type { Card } from './types';
import { Deck } from './Deck';
import { HandEvaluator } from './HandEvaluator';
import { BotAI } from './BotAI';
import { AudioEngine } from './AudioEngine';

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
  actionMessage?: string;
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
  
  logs: string[] = [];
  fastForward: boolean = false;

  onStateChange: (engine: GameEngine) => void = () => {};

  constructor(onStateChange?: (engine: GameEngine) => void) {
    if (onStateChange) this.onStateChange = onStateChange;
    this.initPlayers();
  }

  addLog(msg: string) {
    this.logs.push(msg);
    if (this.logs.length > 55) {
      this.logs.shift();
    }
  }

  getCardReadableString(card: Card): string {
    const suits: Record<string, string> = { hearts: '♥', diamonds: '♦', clubs: '♣', spades: '♠' };
    const ranks: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
    const rankStr = card.rank > 10 ? ranks[card.rank] : card.rank.toString();
    return `${rankStr}${suits[card.suit]}`;
  }

  initPlayers() {
    this.players = [
      { id: 'p1', name: 'You', isBot: false, chips: 500, cards: [], currentBet: 0, status: 'active', mood: '😎', actionMessage: '' },
      { id: 'b1', name: 'Sara', isBot: true, chips: 500, cards: [], currentBet: 0, status: 'active', mood: '😐', actionMessage: '' },
      { id: 'b2', name: 'Leo', isBot: true, chips: 500, cards: [], currentBet: 0, status: 'active', mood: '😐', actionMessage: '' },
      { id: 'b3', name: 'Phil', isBot: true, chips: 500, cards: [], currentBet: 0, status: 'active', mood: '😐', actionMessage: '' }
    ];
    this.dealerIndex = Math.floor(Math.random() * 4);
    this.setDifficulty(this.difficulty);
    this.logs = [];
  }

  setDifficulty(diff: Difficulty) {
    this.difficulty = diff;
    const botPrefix = diff === 'beginner' ? 'Novato' : (diff === 'amateur' ? 'Amateur' : 'Pro');
    if (this.players[1]) this.players[1].name = `Sara (${botPrefix})`;
    if (this.players[2]) this.players[2].name = `Leo (${botPrefix})`;
    if (this.players[3]) this.players[3].name = `Phil (${botPrefix})`;
  }

  notify() {
    this.onStateChange(this);
  }

  startHand() {
    const p1 = this.players[0];
    const botsAlive = this.players.slice(1).some(p => p.chips > 0);
    if (p1.chips <= 0 || !botsAlive) {
      this.phase = 'game-over';
      if (p1.chips <= 0) {
        this.addLog('Partida terminada. Te quedaste sin fichas.');
      } else {
        this.addLog('Partida terminada. ¡Has derrotado a todos los bots!');
      }
      this.notify();
      return;
    }

    if (this.roundsPlayed > 0 && this.roundsPlayed % 4 === 0) {
      this.smallBlind *= 2;
      this.bigBlind *= 2;
    }
    this.roundsPlayed++;

    this.fastForward = false;
    this.deck.reset();
    this.deck.shuffle();
    this.communityCards = [];
    this.pot = 0;
    this.currentBet = 0;
    this.phase = 'pre-flop';

    this.logs = [];
    this.addLog(`--- Mano #${this.roundsPlayed} ---`);
    this.addLog(`Ciegas: $${this.smallBlind}/$${this.bigBlind}`);

    for (const p of this.players) {
      if (p.chips <= 0) {
        p.status = 'out';
      } else {
        p.status = 'active';
        p.cards = [this.deck.draw(), this.deck.draw()];
        p.currentBet = 0;
        p.actionMessage = '';
      }
    }
    
    AudioEngine.playCard();

    this.dealerIndex = this.getNextActivePlayerIndex(this.dealerIndex);
    const sbIndex = this.getNextActivePlayerIndex(this.dealerIndex);
    const bbIndex = this.getNextActivePlayerIndex(sbIndex);
    
    const sbBet = Math.min(this.smallBlind, this.players[sbIndex].chips);
    this.placeBet(sbIndex, sbBet);
    this.addLog(`${this.players[sbIndex].name} pone ciega chica ($${sbBet})`);
    
    const bbBet = Math.min(this.bigBlind, this.players[bbIndex].chips);
    this.placeBet(bbIndex, bbBet);
    this.addLog(`${this.players[bbIndex].name} pone ciega grande ($${bbBet})`);
    
    AudioEngine.playChip();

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
      player.actionMessage = 'ALL-IN 💥';
      this.addLog(`${player.name} va ALL-IN ($${player.currentBet})`);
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
      player.actionMessage = 'Fold 🚫';
      this.addLog(`${player.name} se retira (Fold)`);
      AudioEngine.playFold();
    } else if (action === 'call') {
      const toCall = this.currentBet - player.currentBet;
      const actualBet = Math.min(toCall, player.chips);
      this.placeBet(pIndex, actualBet);
      
      const isCheck = toCall === 0;
      player.actionMessage = isCheck ? 'Check 🤝' : `Call $${actualBet} 🪙`;
      this.addLog(isCheck ? `${player.name} pasa (Check)` : `${player.name} iguala (Call) $${actualBet}`);
      AudioEngine.playChip();
    } else if (action === 'raise') {
      const toCall = this.currentBet - player.currentBet;
      const totalAmount = toCall + raiseAmount;
      const actualBet = Math.min(totalAmount, player.chips);
      this.placeBet(pIndex, actualBet);
      
      player.actionMessage = `Raise $${actualBet} 🔥`;
      this.addLog(`${player.name} sube la apuesta a $${player.currentBet}`);
      AudioEngine.playChip();
      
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
    
    // Clear bot action bubbles for the new street
    for (const p of this.players) {
      p.currentBet = 0;
      // Do not clear 'Folded' or 'All-In' action messages immediately so they are readable
      if (p.status !== 'folded' && p.status !== 'all-in') {
        p.actionMessage = '';
      }
    }
    this.currentBet = 0;
    this.turnHasActed = [false, false, false, false];
    
    this.currentPlayerIndex = this.getNextActivePlayerIndex(this.dealerIndex);

    if (this.phase === 'pre-flop') {
      this.phase = 'flop';
      this.communityCards = [this.deck.draw(), this.deck.draw(), this.deck.draw()];
      this.addLog(`--- Flop: ${this.communityCards.map(c => this.getCardReadableString(c)).join(', ')} ---`);
      AudioEngine.playCard();
    } else if (this.phase === 'flop') {
      this.phase = 'turn';
      const c = this.deck.draw();
      this.communityCards.push(c);
      this.addLog(`--- Turn: ${this.getCardReadableString(c)} ---`);
      AudioEngine.playCard();
    } else if (this.phase === 'turn') {
      this.phase = 'river';
      const c = this.deck.draw();
      this.communityCards.push(c);
      this.addLog(`--- River: ${this.getCardReadableString(c)} ---`);
      AudioEngine.playCard();
    } else if (this.phase === 'river') {
      this.phase = 'showdown';
      this.resolveShowdown();
      return;
    }

    if (this.getPlayersWhoCanAct() <= 1 && this.phase !== 'showdown') {
       // Auto deal remaining cards
       while(this.phase !== 'showdown') {
         if (this.phase === 'flop') { 
           const c = this.deck.draw();
           this.communityCards.push(c); 
           this.addLog(`--- Turn (Auto): ${this.getCardReadableString(c)} ---`);
           this.phase = 'turn'; 
         }
         else if (this.phase === 'turn') { 
           const c = this.deck.draw();
           this.communityCards.push(c); 
           this.addLog(`--- River (Auto): ${this.getCardReadableString(c)} ---`);
           this.phase = 'river'; 
         }
         else if (this.phase === 'river') { this.phase = 'showdown'; }
       }
       AudioEngine.playCard();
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
      this.addLog(`${winner.name} gana el bote de $${this.pot} (Todos se retiraron)`);
      if (winner.id === 'p1') {
        AudioEngine.playWin();
      } else {
        AudioEngine.playChip();
      }
    }
    this.pot = 0;
    this.phase = 'showdown';
    this.notify();

    setTimeout(() => {
      this.phase = 'idle';
      this.showdownResults = null;
      this.notify();
    }, this.fastForward ? 1000 : 4000);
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
    const winnerNames: string[] = [];
    
    let humanWon = false;
    for (const id of winnersIds) {
      const p = this.players.find(pl => pl.id === id);
      if (p) {
        p.chips += splitAmount;
        winningCards.push(...p.cards);
        winnerNames.push(p.name);
        if (p.id === 'p1') humanWon = true;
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

    this.addLog(`Ganador(es): ${winnerNames.join(', ')} con ${description} ($${this.pot})`);
    
    if (humanWon) {
      AudioEngine.playWin();
    } else {
      AudioEngine.playChip();
    }

    this.pot = 0;
    this.notify();
    
    setTimeout(() => {
      this.phase = 'idle';
      this.showdownResults = null;
      this.notify();
    }, this.fastForward ? 1500 : 5000);
  }

  processBotTurn() {
    if (this.phase === 'idle' || this.phase === 'showdown' || this.phase === 'game-over') return;
    const player = this.players[this.currentPlayerIndex];
    if (player && player.isBot) {
      const delay = this.fastForward ? 120 : 1000;
      setTimeout(() => {
        BotAI.makeDecision(this, player);
      }, delay);
    }
  }

  triggerFastForward() {
    this.fastForward = true;
    this.notify();
    this.processBotTurn();
  }
}

