import { useState, useEffect, useRef } from 'react';
import { GameEngine } from './engine/GameEngine';
import { HandEvaluator } from './engine/HandEvaluator';
import { PlayerArea } from './components/PlayerArea';
import { Card } from './components/Card';
import { AudioEngine } from './engine/AudioEngine';

const engine = new GameEngine();

const translateHandName = (name: string): string => {
  const translations: Record<string, string> = {
    'High Card': 'Carta Alta',
    'Pair': 'Pareja',
    'Two Pair': 'Doble Pareja',
    'Three of a Kind': 'Trío',
    'Straight': 'Escalera',
    'Flush': 'Color',
    'Full House': 'Full House',
    'Four of a Kind': 'Póker',
    'Straight Flush': 'Escalera de Color',
    'Royal Flush': 'Escalera Real'
  };
  return translations[name] || name;
};

function App() {
  const [, setTick] = useState(0);
  const [raiseValue, setRaiseValue] = useState<number>(0);
  const [gameState, setGameState] = useState<'menu' | 'playing'>('menu');
  const [difficulty, setDifficulty] = useState<'beginner' | 'amateur' | 'pro'>('beginner');
  const [isMuted, setIsMuted] = useState(AudioEngine.getMuteStatus());

  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    engine.onStateChange = () => {
      setTick(t => t + 1);
    };
    if (gameState === 'playing' && engine.phase === 'idle') {
      engine.startHand();
    }
  }, [gameState]);

  useEffect(() => {
    // Auto-scroll to bottom of log panel when a new log entry is added
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [engine.logs.length]);

  const startGame = (diff: 'beginner' | 'amateur' | 'pro') => {
    AudioEngine.playChip();
    setDifficulty(diff);
    engine.setDifficulty(diff);
    engine.initPlayers();
    engine.roundsPlayed = 0;
    setGameState('playing');
  };

  const handleToggleMute = () => {
    const muted = AudioEngine.toggleMute();
    setIsMuted(muted);
    if (!muted) {
      AudioEngine.playChip();
    }
  };

  if (gameState === 'menu') {
    return (
      <div className="app-container" style={{ textAlign: 'center' }}>
        <h1 className="text-gold title-banner" style={{ fontSize: '54px', marginBottom: '10px' }}>Texas Hold'em</h1>
        <p className="text-muted" style={{ marginBottom: '40px', fontSize: '18px' }}>Selecciona la dificultad de la IA</p>
        
        <div style={{ display: 'flex', gap: '20px', justifyContent: 'center' }}>
          <button className="menu-btn beginner-btn" onClick={() => startGame('beginner')}>
            Principiante 🐣
          </button>
          <button className="menu-btn amateur-btn" onClick={() => startGame('amateur')}>
            Amateur 🤠
          </button>
          <button className="menu-btn pro-btn" onClick={() => startGame('pro')}>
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
    setRaiseValue(0);
  };

  const getHandStrengthName = () => {
    if (!me || me.cards.length === 0 || me.status === 'folded' || me.status === 'out') return '';
    try {
      const handObj = HandEvaluator.evaluate(me.cards, engine.communityCards);
      return handObj ? translateHandName(handObj.name) : '';
    } catch (e) {
      return '';
    }
  };

  const showSkipButton = (me.status === 'folded' || me.status === 'out') && 
                         engine.phase !== 'idle' && 
                         engine.phase !== 'showdown' && 
                         engine.phase !== 'game-over' && 
                         !engine.fastForward;

  return (
    <div className="app-container">
      
      {/* Top Bar for Game Configuration & Audio */}
      <div className="top-settings-bar">
        <div className="game-stats">
          <span>Mano #{engine.roundsPlayed}</span>
          <span className="divider">|</span>
          <span>Dificultad: <strong>{difficulty === 'beginner' ? 'Novato' : difficulty === 'amateur' ? 'Amateur' : 'Pro'}</strong></span>
        </div>
        <button className="sound-toggle" onClick={handleToggleMute} title={isMuted ? "Activar Sonido" : "Silenciar"}>
          {isMuted ? '🔇 Muted' : '🔊 Sonido'}
        </button>
      </div>

      <div className="game-layout">
        
        {/* Main Poker Area */}
        <div className="table-area">
          <div className="poker-table">
            <div className="pot-info">
              <div className="text-muted" style={{ fontSize: '11px', letterSpacing: '1px' }}>BOTE TOTAL</div>
              <div className="pot-amount">${engine.pot}</div>
              <div className="text-muted" style={{fontSize: '11px', marginTop: '4px'}}>
                Ciegas: ${engine.smallBlind}/${engine.bigBlind}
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

            {/* Real-time Hand strength badge next to user cards */}
            {getHandStrengthName() && (
              <div className="user-hand-advisor">
                <span>Tu jugada: </span>
                <strong className="badge-glow">{getHandStrengthName()}</strong>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Game Log */}
        <div className="game-sidebar">
          <div className="sidebar-header">
            <h3>Registro de Partida</h3>
          </div>
          <div className="sidebar-content">
            {engine.logs.map((log, idx) => (
              <div key={idx} className="log-line">
                {log}
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
        </div>

      </div>

      {/* Control Bar (fixed at the bottom) */}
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
            {showSkipButton ? (
              <div className="skip-actions">
                <span>Te has retirado de esta ronda.</span>
                <button className="skip-btn" onClick={() => engine.triggerFastForward()}>
                  ⚡ Saltar Mano (Rápido)
                </button>
              </div>
            ) : engine.fastForward ? (
              <span className="pulse-text text-gold">⚡ Resolviendo ronda rápidamente...</span>
            ) : engine.phase === 'showdown' ? (
              <span className="pulse-text">✨ Revelando cartas en Showdown... ✨</span>
            ) : engine.phase === 'game-over' ? (
              <span>Partida Terminada</span>
            ) : engine.currentPlayerIndex !== -1 && engine.players[engine.currentPlayerIndex] ? (
              <span className="pulse-text">
                Pensando... <strong>{engine.players[engine.currentPlayerIndex].name}</strong> ({engine.players[engine.currentPlayerIndex].mood})
              </span>
            ) : (
              <span>Esperando...</span>
            )}
          </div>
        )}
      </div>

      {/* Showdown Overlay */}
      {engine.phase === 'showdown' && engine.showdownResults && (
        <div className="overlay" style={{ background: 'rgba(0,0,0,0.7)' }}>
          <div className="message-box showdown-box" style={{ animation: 'cardDeal 0.5s ease-out' }}>
            
            <div style={{ display: 'flex', gap: '30px', justifyContent: 'center', marginBottom: '25px', flexWrap: 'wrap' }}>
              <div>
                <div className="showdown-section-title">Comunitarias</div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {engine.communityCards.map((c, i) => {
                    const cardStr = HandEvaluator.getCardString(c);
                    const isHighlight = engine.showdownResults!.winningCardStrings.includes(cardStr);
                    return (
                      <div key={i} className={`showdown-card-slot ${isHighlight ? 'winning-card' : 'dimmed-card'}`}>
                        <Card card={c} />
                      </div>
                    );
                  })}
                </div>
              </div>
              
              <div>
                <div className="showdown-section-title">
                  Mano de {engine.showdownResults.winners.map(id => engine.players.find(p => p.id === id)?.name).join(', ')}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {engine.showdownResults.winningCards.map((c, i) => {
                    const cardStr = HandEvaluator.getCardString(c);
                    const isHighlight = engine.showdownResults!.winningCardStrings.includes(cardStr) || engine.showdownResults!.winningCardStrings.length === 0;
                    return (
                      <div key={i} className={`showdown-card-slot ${isHighlight ? 'winning-card' : 'dimmed-card'}`}>
                        <Card card={c} />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <h2 className="text-gold" style={{ marginBottom: '15px', fontSize: '28px' }}>Resultado de la Mano</h2>
            {engine.showdownResults.winners.includes(me.id) ? (
              <h1 className="text-accent winner-message">¡Ganaste ${engine.showdownResults.amount}! 🎉</h1>
            ) : (
              <h1 className="text-red winner-message">
                {engine.showdownResults.winners.map(id => engine.players.find(p => p.id === id)?.name).join(', ')} ganó ${engine.showdownResults.amount}
              </h1>
            )}
            <p className="text-muted" style={{ fontSize: '18px', marginTop: '10px' }}>
              {translateHandName(engine.showdownResults.description)}
            </p>
          </div>
        </div>
      )}

      {/* Idle state overlay (Round complete) */}
      {engine.phase === 'idle' && engine.roundsPlayed > 0 && (
        <div className="overlay">
          <div className="message-box">
            <h1 className="text-gold">Mano Finalizada</h1>
            <p className="text-muted" style={{ marginBottom: '20px' }}>Prepárate para la siguiente ronda.</p>
            <button className="raise" onClick={() => engine.startHand()}>Siguiente Mano</button>
          </div>
        </div>
      )}

      {/* Game Over state overlay */}
      {engine.phase === 'game-over' && (
        <div className="overlay">
          <div className="message-box">
            {me.chips > 0 ? (
              <h1 className="text-accent" style={{ fontSize: '40px', marginBottom: '15px' }}>¡Ganaste la Partida! 🏆</h1>
            ) : (
              <h1 className="text-red" style={{ fontSize: '40px', marginBottom: '15px' }}>Game Over 💀</h1>
            )}
            <p className="text-muted" style={{ marginBottom: '20px' }}>Te has quedado sin oponentes o sin fichas.</p>
            <button className="call" onClick={() => {
              engine.initPlayers();
              engine.roundsPlayed = 0;
              engine.smallBlind = 2;
              engine.bigBlind = 5;
              engine.startHand();
            }}>Jugar de Nuevo</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
