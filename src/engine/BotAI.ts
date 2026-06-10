import type { Player } from './GameEngine';
import { GameEngine } from './GameEngine';
import { HandEvaluator } from './HandEvaluator';

export class BotAI {
  static updateMood(engine: GameEngine, bot: Player) {
    const handStr = HandEvaluator.evaluate(bot.cards, engine.communityCards);
    const rank = handStr.rank; // 1 to 9
    
    let strength = 'weak';
    if (engine.phase === 'pre-flop') {
      const r1 = bot.cards[0].rank;
      const r2 = bot.cards[1].rank;
      if (r1 === r2 || r1 > 10 || r2 > 10) strength = 'strong';
      else if (r1 > 8 && r2 > 8) strength = 'medium';
    } else {
      if (rank > 2) strength = 'strong';
      else if (rank === 2) strength = 'medium';
    }

    const rand = Math.random();
    
    if (engine.difficulty === 'beginner') {
       if (strength === 'strong') bot.mood = rand > 0.5 ? '😁' : '🤑';
       else if (strength === 'medium') bot.mood = '🙂';
       else bot.mood = rand > 0.5 ? '😰' : '😢';
    } else if (engine.difficulty === 'amateur') {
       if (rand < 0.3) {
         bot.mood = strength === 'strong' ? '😰' : '🤑'; // Bluff
       } else {
         if (strength === 'strong') bot.mood = '😁';
         else if (strength === 'medium') bot.mood = '😐';
         else bot.mood = '😓';
       }
    } else {
       if (rand < 0.8) {
         bot.mood = rand > 0.5 ? '😐' : '🕶️'; // Poker face
       } else {
         bot.mood = strength === 'strong' ? '🤔' : '😎'; // Fake tells
       }
    }
  }

  static makeDecision(engine: GameEngine, bot: Player) {
    const toCall = engine.currentBet - bot.currentBet;
    const canCheck = toCall === 0;
    
    let aggroModifier = 0;
    if (engine.difficulty === 'beginner') aggroModifier = -0.2;
    if (engine.difficulty === 'pro') aggroModifier = 0.3;

    const handStr = HandEvaluator.evaluate(bot.cards, engine.communityCards);
    const handRankIndex = handStr.rank; 
    
    let aggression = Math.random() + aggroModifier; 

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
