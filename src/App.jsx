import React, { useState, useEffect, useRef } from 'react';

export default function App() {
  // --- STATE MANAGEMENT ---
  // pointsCount: Number of points configured by the user (default: 10)
  const [pointsInput, setPointsInput] = useState('10');
  const [pointsCount, setPointsCount] = useState(10);
  
  // pointsArray: Array containing all generated points.
  // Each point: { id, order, x, y, isClicked, isFading, fadeRemaining }
  const [pointsArray, setPointsArray] = useState([]);
  
  // gameStatus: 'IDLE' (not started), 'PLAYING' (active), 'GAME_OVER' (lost), 'ALL_CLEARED' (won)
  const [gameStatus, setGameStatus] = useState('IDLE');
  
  // time: elapsed time in milliseconds
  const [time, setTime] = useState(0);
  
  // nextExpectedOrder: next number that the user needs to click (starts at 1)
  const [nextExpectedOrder, setNextExpectedOrder] = useState(1);
  
  // isAutoPlay: Toggle state for machine autoplay
  const [isAutoPlay, setIsAutoPlay] = useState(false);

  // --- TIMER EFFECT ---
  // Using high-precision Date.now() subtraction to prevent setInterval drift,
  // running every 50ms to ensure real-time UI updates (rendered at 1 decimal place).
  useEffect(() => {
    let interval = null;
    if (gameStatus === 'PLAYING') {
      const startTime = Date.now() - time;
      interval = setInterval(() => {
        setTime(Date.now() - startTime);
      }, 50);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [gameStatus]);

  // --- AUTOPLAY EFFECT ---
  // Triggers autoplay clicks sequentially with a delay of 300ms.
  // Automatically restarts the timer on next expected point changes.
  useEffect(() => {
    if (!isAutoPlay || gameStatus !== 'PLAYING') return;

    const autoPlayTimer = setTimeout(() => {
      if (nextExpectedOrder <= pointsCount) {
        handlePointClick(nextExpectedOrder - 1, nextExpectedOrder);
      }
    }, 300); // 300ms delay between actions

    return () => clearTimeout(autoPlayTimer);
  }, [isAutoPlay, nextExpectedOrder, gameStatus, pointsCount]);

  // --- ACTION HANDLERS ---
  
  // Start or Restart Game logic
  const handlePlayOrRestart = () => {
    const parsedCount = parseInt(pointsInput, 10);
    if (isNaN(parsedCount) || parsedCount <= 0) {
      alert('Vui lòng nhập một số lượng point hợp lệ lớn hơn 0!');
      return;
    }
    
    // Safety check: cap at 1,000,000 to prevent system crash
    const count = Math.min(parsedCount, 1000000);
    setPointsCount(count);
    
    // Generate new points with coordinates centered in playfield (from 4% to 96%)
    // to prevent circular points (diameter 44px) from spilling over borders.
    const newPoints = [];
    for (let i = 0; i < count; i++) {
      newPoints.push({
        id: i,
        order: i + 1,
        x: 4 + Math.random() * 92,
        y: 4 + Math.random() * 92,
        isClicked: false,
        isFading: false,
        fadeRemaining: 0.3,
      });
    }

    setPointsArray(newPoints);
    setNextExpectedOrder(1);
    setTime(0);
    setGameStatus('PLAYING');
  };

  // Click handler on point
  const handlePointClick = (index, order) => {
    if (gameStatus !== 'PLAYING') return;

    // Check if the clicked point is the correct order (nextExpectedOrder)
    if (order !== nextExpectedOrder) {
      // Wrong click: Game Over instantly
      setGameStatus('GAME_OVER');
      return;
    }

    // Correct click: Proceed with fade-out
    setNextExpectedOrder(prev => prev + 1);

    // 1. Mark point as fading
    setPointsArray(prev => {
      const updated = [...prev];
      if (updated[index]) {
        updated[index] = {
          ...updated[index],
          isFading: true,
          fadeRemaining: 0.3,
        };
      }
      return updated;
    });

    // 2. Countdown fade time state (300ms total, update every 100ms)
    let remaining = 0.3;
    const countdownInterval = setInterval(() => {
      remaining = Math.max(0, remaining - 0.1);
      setPointsArray(prev => {
        const updated = [...prev];
        if (updated[index]) {
          updated[index] = {
            ...updated[index],
            fadeRemaining: parseFloat(remaining.toFixed(1)),
          };
        }
        return updated;
      });
      if (remaining <= 0) {
        clearInterval(countdownInterval);
      }
    }, 100);

    // 3. Complete fade-out after 300ms, mark as isClicked=true (remove completely)
    setTimeout(() => {
      clearInterval(countdownInterval);
      setPointsArray(prev => {
        const updated = [...prev];
        if (updated[index]) {
          updated[index] = {
            ...updated[index],
            isClicked: true,
            isFading: false,
            fadeRemaining: 0,
          };
        }

        // Testcase 6 (Delay Note): Check if this was the last point (order === N)
        // Set game status to ALL_CLEARED only after the last point's fade-out completes.
        if (order === pointsCount) {
          setGameStatus('ALL_CLEARED');
        }
        return updated;
      });
    }, 300);
  };

  // --- PROGRESSIVE RENDERING (SLIDING WINDOW) ---
  // For massive numbers like N = 200,000, we slice the array dynamically
  // to render only up to 1000 upcoming points.
  // We keep recently clicked points (nextExpectedOrder - 5) in the DOM
  // so their 300ms fade-out transition can render completely.
  const startIdx = Math.max(0, nextExpectedOrder - 5);
  const endIdx = Math.min(pointsCount, nextExpectedOrder + 1000);
  const activePoints = pointsArray
    .slice(startIdx, endIdx)
    .filter(p => !p.isClicked);

  // Formatting time (ms to seconds, e.g. 1500ms -> 1.5s)
  const formatTime = (ms) => {
    return (ms / 1000).toFixed(1) + 's';
  };

  return (
    <div className="game-container">
      <h1 className="game-title">Let's Play</h1>
      
      {/* Khối điều khiển (Top Bar) */}
      <div className="controls-bar">
        <div className="control-row">
          <div className="control-group">
            <span className="control-label">Points:</span>
            <input
              id="points-input"
              className="input-points"
              type="number"
              value={pointsInput}
              onChange={(e) => setPointsInput(e.target.value)}
              disabled={gameStatus === 'PLAYING'}
              min="1"
              max="1000000"
            />
          </div>
          <div className="control-group">
            <span className="control-label">Time:</span>
            <span className="time-display" id="time-display">
              {formatTime(time)}
            </span>
          </div>
        </div>

        <div className="control-row">
          <button
            id="btn-play-restart"
            className="btn btn-primary"
            onClick={handlePlayOrRestart}
          >
            {gameStatus === 'IDLE' ? 'Play' : 'Restart'}
          </button>
          
          <button
            id="btn-autoplay"
            className={`btn ${isAutoPlay ? 'btn-autoplay-on' : 'btn-outline'}`}
            onClick={() => setIsAutoPlay(prev => !prev)}
          >
            Auto Play: {isAutoPlay ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Khung chơi game (Playfield) */}
      <div className="playfield" id="playfield">
        {activePoints.map((point) => (
          <div
            key={point.id}
            className={`point-circle ${point.isFading ? 'fading' : ''}`}
            style={{
              left: `${point.x}%`,
              top: `${point.y}%`,
            }}
            onClick={() => handlePointClick(point.id, point.order)}
          >
            <span>{point.order}</span>
            {point.isFading && (
              <span className="countdown-text">{point.fadeRemaining}s</span>
            )}
          </div>
        ))}

        {/* Trạng thái Kết thúc Trò chơi Overlays */}
        {gameStatus === 'GAME_OVER' && (
          <div className="status-overlay" id="game-over-overlay">
            <div className="status-card">
              <h2 className="status-title danger">Game Over</h2>
              <p className="status-desc">Bạn đã click sai thứ tự!</p>
            </div>
          </div>
        )}

        {gameStatus === 'ALL_CLEARED' && (
          <div className="status-overlay" id="all-cleared-overlay">
            <div className="status-card">
              <h2 className="status-title success">All Cleared</h2>
              <p className="status-desc">Chúc mừng! Bạn đã hoàn thành trong {formatTime(time)}!</p>
            </div>
          </div>
        )}
      </div>

      {/* Footer Info represent next target */}
      {gameStatus === 'PLAYING' && (
        <div className="info-footer" id="info-footer">
          <span>Target: {nextExpectedOrder}</span>
          <span>Remaining: {pointsCount - nextExpectedOrder + 1} / {pointsCount}</span>
        </div>
      )}
    </div>
  );
}
