import type { Player } from './GameEngine';
import { GameEngine } from './GameEngine';
import { HandEvaluator } from './HandEvaluator';

export class BotAI {
  static makeDecision(engine: GameEngine, bot: Player) {
    const toCall = engine.currentBet - bot.currentBet;
    const canCheck = toCall === 0;

    // Lógica muy básica de IA, solo para que no haga fold siempre.
    // En una app real, aquí se evaluarían probabilidades (pot odds) y fuerza de la mano.
    
    // Evaluar la fuerza de la mano
    const handStr = HandEvaluator.evaluate(bot.cards, engine.communityCards);
    const handRankIndex = handStr.rank; // pokersolver rank from 1 to 9
    
    let aggression = Math.random(); 

    if (engine.phase === 'pre-flop') {
      // Basic preflop
      const rank1 = bot.cards[0].rank;
      const rank2 = bot.cards[1].rank;
      const isPair = rank1 === rank2;
      const highCards = rank1 > 10 || rank2 > 10;
      
      if (isPair || highCards || aggression > 0.4) {
        if (aggression > 0.8 && bot.chips > toCall) {
          engine.playerAction(bot.id, 'raise', engine.bigBlind * 2);
        } else {
          engine.playerAction(bot.id, 'call');
        }
      } else {
        if (canCheck) engine.playerAction(bot.id, 'call'); // checks
        else engine.playerAction(bot.id, 'fold');
      }
    } else {
      // Post-flop
      if (handRankIndex > 1) { // Pair or better
        if (aggression > 0.7 && bot.chips > toCall) {
          engine.playerAction(bot.id, 'raise', engine.bigBlind * 2);
        } else {
          engine.playerAction(bot.id, 'call');
        }
      } else { // High card
        if (canCheck) {
          engine.playerAction(bot.id, 'call'); // basically check
        } else if (aggression > 0.8) {
          engine.playerAction(bot.id, 'call'); // bluff call
        } else {
          engine.playerAction(bot.id, 'fold');
        }
      }
    }
  }
}
