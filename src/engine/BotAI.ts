import type { Player } from './GameEngine';
import { GameEngine } from './GameEngine';
import { HandEvaluator } from './HandEvaluator';

export class BotAI {
  static updateMood(engine: GameEngine, bot: Player) {
    const handStr = HandEvaluator.evaluate(bot.cards, engine.communityCards);
    const rank = handStr.rank; // 1 to 9 (1: High Card, 2: Pair, 3: Two Pair, etc.)
    
    let strength = 'weak';
    if (engine.phase === 'pre-flop') {
      const r1 = bot.cards[0].rank;
      const r2 = bot.cards[1].rank;
      if (r1 === r2 || r1 > 11 || r2 > 11) strength = 'strong';
      else if (r1 > 8 && r2 > 8) strength = 'medium';
    } else {
      if (rank > 2) strength = 'strong';
      else if (rank === 2) strength = 'medium';
    }

    const rand = Math.random();

    // Moods specific to personalities
    if (bot.id === 'b1') {
      // Sara - Conservadora
      if (strength === 'strong') bot.mood = '😊';
      else if (strength === 'medium') bot.mood = '😐';
      else bot.mood = rand > 0.5 ? '😰' : '😓';
    } else if (bot.id === 'b2') {
      // Leo - Agresivo (Maniatic)
      if (strength === 'strong') bot.mood = '🤑';
      else if (strength === 'medium') bot.mood = '😜';
      else bot.mood = rand > 0.5 ? '😎' : '😏'; // Mantiene poker face o chulería al farolear
    } else {
      // Phil - Pro (Calculador)
      if (rand < 0.85) {
        bot.mood = rand > 0.5 ? '😐' : '🕶️'; // Cara de poker impecable
      } else {
        bot.mood = strength === 'strong' ? '🤔' : '😎';
      }
    }
  }

  static makeDecision(engine: GameEngine, bot: Player) {
    const toCall = engine.currentBet - bot.currentBet;
    const canCheck = toCall === 0;
    const handStr = HandEvaluator.evaluate(bot.cards, engine.communityCards);
    const handRankIndex = handStr.rank; 
    const rand = Math.random();

    let action: 'fold' | 'call' | 'raise' = 'fold';
    let raiseAmount = 0;
    let quote = '';

    // Sara (Bot 1): Conservadora (Tight-Passive)
    if (bot.id === 'b1') {
      if (engine.phase === 'pre-flop') {
        const rank1 = bot.cards[0].rank;
        const rank2 = bot.cards[1].rank;
        const isPair = rank1 === rank2;
        const highCards = rank1 > 11 || rank2 > 11;

        if (isPair || (highCards && toCall <= engine.bigBlind * 2)) {
          if (isPair && rank1 >= 12 && rand > 0.6 && bot.chips > toCall) {
            action = 'raise';
            raiseAmount = engine.bigBlind;
          } else {
            action = 'call';
          }
        } else {
          action = canCheck ? 'call' : 'fold';
        }
      } else {
        // Post-flop
        if (handRankIndex >= 3) { // Two Pair or better
          if (rand > 0.7 && bot.chips > toCall) {
            action = 'raise';
            raiseAmount = engine.bigBlind * 2;
          } else {
            action = 'call';
          }
        } else if (handRankIndex === 2) { // Pair
          action = toCall <= engine.bigBlind * 2 ? 'call' : 'fold';
        } else {
          action = canCheck ? 'call' : 'fold';
        }
      }

      // Dialogues for Sara
      if (action === 'fold') {
        quote = rand > 0.5 ? 'No vale la pena arriesgarse.' : 'Me retiro por ahora.';
      } else if (action === 'call') {
        quote = canCheck ? 'Paso (Check).' : 'Igualo tu apuesta.';
      } else if (action === 'raise') {
        quote = 'Creo que tengo muy buenas cartas.';
      }
    }

    // Leo (Bot 2): Agresivo (Loose-Aggressive / Maniac)
    else if (bot.id === 'b2') {
      const aggression = rand; // 0 to 1
      if (engine.phase === 'pre-flop') {
        if (aggression > 0.25) { // Juega el 75% de las manos
          if (aggression > 0.75 && bot.chips > toCall) {
            action = 'raise';
            raiseAmount = engine.bigBlind * 2;
          } else {
            action = 'call';
          }
        } else {
          action = canCheck ? 'call' : 'fold';
        }
      } else {
        // Post-flop
        if (handRankIndex >= 2) { // Cualquier pareja
          if (aggression > 0.45 && bot.chips > toCall) {
            action = 'raise';
            raiseAmount = engine.bigBlind * 3;
          } else {
            action = 'call';
          }
        } else { // Carta alta (Bluff)
          if (aggression > 0.8 && bot.chips > toCall) {
            action = 'raise';
            raiseAmount = engine.bigBlind * 2;
          } else if (aggression > 0.5 || canCheck) {
            action = 'call'; // Float or check
          } else {
            action = 'fold';
          }
        }
      }

      // Dialogues for Leo
      if (action === 'fold') {
        quote = '¡Mejor me guardo para la siguiente!';
      } else if (action === 'call') {
        quote = canCheck ? '¡Vamos a ver la siguiente carta!' : '¡Acepto el reto! Igualo.';
      } else if (action === 'raise') {
        quote = rand > 0.5 ? '¡Es hora de subir la temperatura! 🔥' : '¡Apuesto fuerte! ¿Te vas a acobardar?';
      }
    }

    // Phil (Bot 3): Pro (Tight-Aggressive)
    else {
      if (engine.phase === 'pre-flop') {
        const rank1 = bot.cards[0].rank;
        const rank2 = bot.cards[1].rank;
        const isPair = rank1 === rank2;
        const isConnected = Math.abs(rank1 - rank2) === 1;
        const highCard = rank1 >= 11 || rank2 >= 11;

        if (isPair || highCard || (isConnected && rand > 0.4)) {
          if ((isPair && rank1 >= 10) || (rank1 >= 13 && rank2 >= 13)) {
            action = 'raise';
            raiseAmount = engine.bigBlind * 2;
          } else {
            action = 'call';
          }
        } else {
          action = canCheck ? 'call' : 'fold';
        }
      } else {
        // Post-flop
        if (handRankIndex >= 3) { // Two pair+
          action = 'raise';
          raiseAmount = engine.bigBlind * 2.5;
        } else if (handRankIndex === 2) { // Pair
          const isTopPair = bot.cards.some(c => c.rank === engine.communityCards[0]?.rank || c.rank > 10);
          if (isTopPair && rand > 0.6 && bot.chips > toCall) {
            action = 'raise';
            raiseAmount = engine.bigBlind * 2;
          } else {
            action = 'call';
          }
        } else { // Draw/Nothing
          // Smart bluff occasionally
          if (rand > 0.88 && bot.chips > toCall) {
            action = 'raise';
            raiseAmount = engine.bigBlind * 2;
          } else {
            action = canCheck ? 'call' : 'fold';
          }
        }
      }

      // Dialogues for Phil
      if (action === 'fold') {
        quote = 'Retirarse a tiempo es parte de la estrategia.';
      } else if (action === 'call') {
        quote = canCheck ? 'Paso.' : 'Igualo. Sigamos adelante.';
      } else if (action === 'raise') {
        quote = rand > 0.5 ? 'Subo. La matemática está de mi lado.' : 'Apuesto fuerte.';
      }
    }

    // Set action message as bubble quote
    bot.actionMessage = quote;
    
    // Execute action
    engine.playerAction(bot.id, action, action === 'raise' ? raiseAmount : 0);
  }
}

