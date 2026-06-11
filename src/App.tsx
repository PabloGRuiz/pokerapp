import { useState, useEffect } from 'react';
import { GameEngine } from './engine/GameEngine';
import { HandEvaluator } from './engine/HandEvaluator';
import { PlayerArea } from './components/PlayerArea';
import { Card } from './components/Card';

const engine = new GameEngine();

function App() {
  const [, setTick] = useState(0);
  const [raiseValue, setRaiseValue] = useState<number>(0);
  const [gameState, setGameState] = useState<'menu' | 'playing'>('menu');
  const [difficulty, setDifficulty] = useState<'beginner' | 'amateur' | 'pro'>('beginner');

  useEffect(() => {
    engine.onStateChange = () => {
      setTick(t => t + 1);
    };
    // Initialize first hand automatically, unless game over
    if (gameState === 'playing' && engine.phase === 'idle') {
      engine.startHand();
    }
  }, [gameState]);

  const startGame = (diff: 'beginner' | 'amateur' | 'pro') => {
    setDifficulty(diff);
    engine.setDifficulty(diff);
    engine.initPlayers();
    engine.roundsPlayed = 0;
    setGameState('playing');
  };

  if (gameState === 'menu') {
    return (
      <div className="app-container" style={{ textAlign: 'center' }}>
        <h1 className="text-gold" style={{ fontSize: '48px', marginBottom: '10px' }}>Texas Hold'em</h1>
        <p className="text-muted" style={{ marginBottom: '40px', fontSize: '18px' }}>Selecciona la dificultad de la IA</p>
        
        <div style={{ display: 'flex', gap: '20px', justifyContent: 'center' }}>
          <button style={{ padding: '20px 40px', fontSize: '20px', background: '#3b82f6' }} onClick={() => startGame('beginner')}>
            Principiante 🐣
          </button>
          <button style={{ padding: '20px 40px', fontSize: '20px', background: '#f59e0b' }} onClick={() => startGame('amateur')}>
            Amateur 🤠
          </button>
          <button style={{ padding: '20px 40px', fontSize: '20px', background: '#ef4444' }} onClick={() => startGame('pro')}>
            Profesional 🕶️
          </button>
        </div>
      </div>
    );
  }

  const me = engine.players[0];
  const b1 = engine.players[1];
  const b2 = engine.players[2];
  const b3 = engine.players[3];

  const isMyTurn = engine.currentPlayerIndex === 0 && engine.phase !== 'idle' && engine.phase !== 'showdown' && engine.phase !== 'game-over';
  
  const handleAction = (action: 'fold'|'call'|'raise') => {
    if (!isMyTurn) return;
    engine.playerAction(me.id, action, action === 'raise' ? engine.bigBlind * 2 : 0);
  };

  const toCall = engine.currentBet - me.currentBet;
  const canCheck = toCall === 0;

  const minRaiseCost = Math.min(toCall + engine.bigBlind, me.chips);
  const actualRaiseValue = Math.max(minRaiseCost, Math.min(raiseValue || minRaiseCost, me.chips));

  const handleRaise = () => {
    if (!isMyTurn) return;
    const amount = actualRaiseValue - toCall;
    engine.playerAction(me.id, 'raise', Math.max(0, amount));
    setRaiseValue(0); // Reset for next turn
  };

  return (
    <div className="app-container">
      <div className="poker-table">
        <div className="pot-info">
          <div className="text-muted">POT</div>
          <div className="pot-amount">${engine.pot}</div>
          <div className="text-muted" style={{fontSize: 12, marginTop: 4}}>
            Blinds: {engine.smallBlind}/{engine.bigBlind} | Dificultad: {difficulty === 'beginner' ? 'Novato' : difficulty === 'amateur' ? 'Amateur' : 'Pro'}
          </div>
        </div>
        
        <div className="community-cards">
          {[0,1,2,3,4].map(i => (
            engine.communityCards[i] 
              ? <Card key={i} card={engine.communityCards[i]} />
              : <div key={i} className="card-placeholder" />
          ))}
        </div>

        <PlayerArea 
          player={b2} 
          position="top" 
          isDealer={engine.dealerIndex === 2} 
          isActiveTurn={engine.currentPlayerIndex === 2}
          isGameOver={engine.phase === 'showdown' || engine.phase === 'game-over'}
        />
        <PlayerArea 
          player={b1} 
          position="left" 
          isDealer={engine.dealerIndex === 1} 
          isActiveTurn={engine.currentPlayerIndex === 1}
          isGameOver={engine.phase === 'showdown' || engine.phase === 'game-over'}
        />
        <PlayerArea 
          player={b3} 
          position="right" 
          isDealer={engine.dealerIndex === 3} 
          isActiveTurn={engine.currentPlayerIndex === 3}
          isGameOver={engine.phase === 'showdown' || engine.phase === 'game-over'}
        />
        <PlayerArea 
          player={me} 
          position="bottom" 
          isDealer={engine.dealerIndex === 0} 
          isActiveTurn={engine.currentPlayerIndex === 0}
          isGameOver={engine.phase === 'showdown' || engine.phase === 'game-over'}
        />
      </div>

      <div className="controls-bar">
        {isMyTurn && me.status === 'active' ? (
          <div className="controls-content">
            <button className="fold" onClick={() => handleAction('fold')}>Retirarse (Fold)</button>
            <button className="call" onClick={() => handleAction('call')}>
              {canCheck ? 'Pasar (Check)' : `Igualar (Call) $${toCall}`}
            </button>
            
            <div className="raise-container">
              <span className="raise-label">Subir a: <strong>${me.currentBet + actualRaiseValue}</strong></span>
              <div className="raise-slider-group">
                <input 
                  type="range" 
                  min={minRaiseCost} 
                  max={me.chips} 
                  step={engine.bigBlind}
                  value={actualRaiseValue} 
                  onChange={e => setRaiseValue(Number(e.target.value))} 
                  disabled={me.chips <= toCall}
                  className="raise-slider"
                />
                <button className="raise" onClick={handleRaise} disabled={me.chips <= toCall}>
                  Confirmar Subida
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="status-message">
            {engine.phase === 'showdown' ? (
              <span className="pulse-text">✨ Resolviendo la mano... ✨</span>
            ) : engine.phase === 'game-over' ? (
              <span>Partida Terminada</span>
            ) : engine.currentPlayerIndex !== -1 && engine.players[engine.currentPlayerIndex] ? (
              <span className="pulse-text">
                🤖 Turno de <strong>{engine.players[engine.currentPlayerIndex].name}</strong>... {engine.players[engine.currentPlayerIndex].mood}
              </span>
            ) : (
              <span>Esperando...</span>
            )}
          </div>
        )}
      </div>

      {engine.phase === 'showdown' && engine.showdownResults && (
        <div className="overlay" style={{ background: 'rgba(0,0,0,0.6)' }}>
          <div className="message-box" style={{ animation: 'cardDeal 0.5s ease-out' }}>
            
            <div style={{ display: 'flex', gap: '30px', justifyContent: 'center', marginBottom: '20px' }}>
              <div>
                <div className="text-muted" style={{ marginBottom: '8px', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>Comunitarias</div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {engine.communityCards.map((c, i) => {
                    const cardStr = HandEvaluator.getCardString(c);
                    const isHighlight = engine.showdownResults!.winningCardStrings.includes(cardStr);
                    return (
                      <div key={i} style={{ opacity: isHighlight ? 1 : 0.3, transform: isHighlight ? 'translateY(-10px)' : 'none', transition: 'all 0.3s', boxShadow: isHighlight ? '0 0 15px rgba(16, 185, 129, 0.6)' : 'none', borderRadius: '8px' }}>
                        <Card card={c} />
                      </div>
                    );
                  })}
                </div>
              </div>
              
              <div>
                <div className="text-muted" style={{ marginBottom: '8px', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>Mano de {engine.showdownResults.winners.map(id => engine.players.find(p => p.id === id)?.name).join(', ')}</div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {engine.showdownResults.winningCards.map((c, i) => {
                    const cardStr = HandEvaluator.getCardString(c);
                    const isHighlight = engine.showdownResults!.winningCardStrings.includes(cardStr) || engine.showdownResults!.winningCardStrings.length === 0;
                    return (
                      <div key={i} style={{ opacity: isHighlight ? 1 : 0.3, transform: isHighlight ? 'translateY(-10px)' : 'none', transition: 'all 0.3s', boxShadow: isHighlight ? '0 0 15px rgba(16, 185, 129, 0.6)' : 'none', borderRadius: '8px' }}>
                        <Card card={c} />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <h2 className="text-gold" style={{ marginBottom: 10 }}>Resultado de la Mano</h2>
            {engine.showdownResults.winners.includes(me.id) ? (
              <h1 className="text-accent">¡Ganaste ${engine.showdownResults.amount}!</h1>
            ) : (
              <h1 className="text-red">
                {engine.showdownResults.winners.map(id => engine.players.find(p => p.id === id)?.name).join(', ')} ganó ${engine.showdownResults.amount}
              </h1>
            )}
            <p className="text-muted" style={{ fontSize: 18, marginTop: 10 }}>{engine.showdownResults.description}</p>
          </div>
        </div>
      )}

      {engine.phase === 'idle' && engine.roundsPlayed > 0 && (
        <div className="overlay">
          <div className="message-box">
            <h1>Hand Complete</h1>
            <button onClick={() => engine.startHand()}>Next Hand</button>
          </div>
        </div>
      )}

      {engine.phase === 'game-over' && (
        <div className="overlay">
          <div className="message-box">
            {me.chips > 0 ? (
              <h1 className="text-accent">You Win!</h1>
            ) : (
              <h1 className="text-red">Game Over</h1>
            )}
            <button onClick={() => {
              engine.initPlayers();
              engine.roundsPlayed = 0;
              engine.smallBlind = 2;
              engine.bigBlind = 5;
              engine.startHand();
            }}>Play Again</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
