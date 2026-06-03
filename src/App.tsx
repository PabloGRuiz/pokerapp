import { useState, useEffect } from 'react';
import { GameEngine } from './engine/GameEngine';
import { PlayerArea } from './components/PlayerArea';
import { Card } from './components/Card';

const engine = new GameEngine();

function App() {
  const [, setTick] = useState(0);

  useEffect(() => {
    engine.onStateChange = () => {
      setTick(t => t + 1);
    };
    // Initialize first hand automatically, unless game over
    engine.startHand();
  }, []);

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

  return (
    <div className="app-container">
      <div className="poker-table">
        <div className="pot-info">
          <div className="text-muted">POT</div>
          <div className="pot-amount">${engine.pot}</div>
          <div className="text-muted" style={{fontSize: 12, marginTop: 4}}>
            Blinds: {engine.smallBlind}/{engine.bigBlind}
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

      {isMyTurn && me.status === 'active' && (
        <div className="controls">
          <button className="fold" onClick={() => handleAction('fold')}>Retirarse (Fold)</button>
          <button className="call" onClick={() => handleAction('call')}>
            {canCheck ? 'Pasar (Check)' : `Igualar (Call) $${toCall}`}
          </button>
          <button className="raise" onClick={() => handleAction('raise')} disabled={me.chips <= toCall}>
            Subir (Raise)
          </button>
        </div>
      )}

      {engine.phase === 'showdown' && engine.showdownResults && (
        <div className="overlay" style={{ background: 'rgba(0,0,0,0.6)' }}>
          <div className="message-box" style={{ animation: 'cardDeal 0.5s ease-out' }}>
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
