
import { useState } from 'react'
import './App.css'

function App() {
  const [screen, setScreen] = useState('home')
  const [selectedMode, setSelectedMode] = useState('')
  const [selectedDifficulty, setSelectedDifficulty] = useState('')
  const [notice, setNotice] = useState('')

  const chooseMode = (mode) => {
    setSelectedMode(mode)
    setNotice('')
  }

  const goBack = () => {
    setScreen('home')
    setSelectedMode('')
    setSelectedDifficulty('')
    setNotice('')
  }

  const continueMode = () => {
    if (selectedMode === 'single') {
      setScreen('difficulty')
      setNotice('')
    } else {
      setNotice(
        'Two Player selected! Private room setup will be built in a later step.'
      )
    }
  }

  const difficulties = [
    {
      name: 'Easy',
      level: 'LEVEL 01',
      coins: 10,
      description: 'Warm up with familiar brands and recognizable logos.',
      icon: '🟢',
    },
    {
      name: 'Medium',
      level: 'LEVEL 02',
      coins: 25,
      description: 'Put your brand knowledge to the test with a tougher challenge.',
      icon: '🟡',
    },
    {
      name: 'Hard',
      level: 'LEVEL 03',
      coins: 50,
      description: 'Only true logo masters can conquer this challenge.',
      icon: '🔴',
    },
  ]

  return (
    <div className="app">
      <nav className="navbar">
        <div className="brand">
          <span className="brand-icon">⚡</span>
          LogoRush
        </div>

        <div className="nav-tag">THE ULTIMATE LOGO CHALLENGE</div>
      </nav>

      {screen === 'home' ? (
        <main className="hero">
          <div className="hero-content">
            <div className="eyebrow">
              <span className="live-dot"></span>
              READY. SET. GUESS.
            </div>

            <h1>
              HOW WELL DO YOU
              <br />
              <span>KNOW YOUR BRANDS?</span>
            </h1>

            <p className="description">
              Recognize the logo. Type the brand. Beat the challenge.
              Put your brand knowledge to the ultimate test.
            </p>

            <button
              className="play-button"
              onClick={() => setScreen('modes')}
            >
              START PLAYING <span>→</span>
            </button>

            <div className="features">
              <div>
                <strong>01</strong>
                <span>GUESS LOGOS</span>
              </div>
              <div>
                <strong>02</strong>
                <span>EARN COINS</span>
              </div>
              <div>
                <strong>03</strong>
                <span>BE THE CHAMPION</span>
              </div>
            </div>
          </div>

          <div className="visual">
            <div className="glow"></div>
            <div className="logo-card">
              <span className="question-mark">?</span>
              <div className="card-caption">CAN YOU IDENTIFY THIS?</div>
            </div>
            <div className="floating-tag tag-one">⚡ QUICK THINKING</div>
            <div className="floating-tag tag-two">🏆 BIG REWARDS</div>
          </div>
        </main>
      ) : screen === 'modes' ? (
        <main className="mode-screen">
          <button className="back-button" onClick={goBack}>
            ← BACK TO HOME
          </button>

          <div className="mode-heading">
            <div className="eyebrow">
              <span className="live-dot"></span>
              CHOOSE YOUR EXPERIENCE
            </div>

            <h1>
              SELECT YOUR
              <br />
              <span>GAME MODE</span>
            </h1>

            <p className="description">
              Play solo and beat your own records, or challenge
              someone in a real-time logo battle.
            </p>
          </div>

          <div className="mode-cards">
            <button
              className={`mode-card ${selectedMode === 'single' ? 'selected' : ''}`}
              onClick={() => chooseMode('single')}
              aria-pressed={selectedMode === 'single'}
            >
              <div className="mode-icon">👤</div>
              <div className="mode-number">MODE 01</div>
              <h2>Single Player</h2>
              <p>
                Test your brand knowledge, earn coins, unlock hints
                and conquer three difficulty levels.
              </p>

              <div className="mode-details">
                <span>🎯 Easy / Medium / Hard</span>
                <span>🪙 Earn coins & rewards</span>
                <span>🏆 Beat your high score</span>
              </div>

              <div className="mode-select">
                {selectedMode === 'single' ? 'SELECTED ✓' : 'SELECT MODE →'}
              </div>
            </button>

            <button
              className={`mode-card ${selectedMode === 'two' ? 'selected' : ''}`}
              onClick={() => chooseMode('two')}
              aria-pressed={selectedMode === 'two'}
            >
              <div className="mode-icon">⚔️</div>
              <div className="mode-number">MODE 02</div>
              <h2>Two Player</h2>
              <p>
                Invite a friend, join a private room and race to
                identify the same logos before the timer runs out.
              </p>

              <div className="mode-details">
                <span>👥 Private game rooms</span>
                <span>⏱️ 60-second challenges</span>
                <span>🔥 Real-time competition</span>
              </div>

              <div className="mode-select">
                {selectedMode === 'two' ? 'SELECTED ✓' : 'SELECT MODE →'}
              </div>
            </button>
          </div>

          {selectedMode && (
            <div className="selection-footer">
              <p>
                <span className="live-dot"></span>
                {selectedMode === 'single'
                  ? 'Single Player mode selected'
                  : 'Two Player mode selected'}
              </p>

              <button className="continue-button" onClick={continueMode}>
                CONTINUE <span>→</span>
              </button>

              {notice && <div className="mode-notice">{notice}</div>}
            </div>
          )}
        </main>
      ) : (
        <main className="difficulty-screen">
          <button
            className="back-button"
            onClick={() => {
              setScreen('modes')
              setSelectedDifficulty('')
            }}
          >
            ← BACK TO MODES
          </button>

          <div className="mode-heading">
            <div className="eyebrow">
              <span className="live-dot"></span>
              SINGLE PLAYER
            </div>

            <h1>
              CHOOSE YOUR
              <br />
              <span>DIFFICULTY</span>
            </h1>

            <p className="description">
              Pick your challenge. The harder the level, the bigger
              the coin reward!
            </p>
          </div>

          <div className="difficulty-cards">
            {difficulties.map((difficulty) => (
              <button
                key={difficulty.name}
                className={`difficulty-card ${
                  selectedDifficulty === difficulty.name ? 'selected' : ''
                }`}
                onClick={() => setSelectedDifficulty(difficulty.name)}
                aria-pressed={selectedDifficulty === difficulty.name}
              >
                <div className="difficulty-icon">{difficulty.icon}</div>
                <div className="mode-number">{difficulty.level}</div>
                <h2>{difficulty.name}</h2>
                <p>{difficulty.description}</p>

                <div className="difficulty-reward">
                  <span>🪙</span>
                  <strong>{difficulty.coins} COINS</strong>
                  <small>PER CORRECT ANSWER</small>
                </div>

                <div className="mode-select">
                  {selectedDifficulty === difficulty.name
                    ? 'SELECTED ✓'
                    : 'SELECT LEVEL →'}
                </div>
              </button>
            ))}
          </div>

          {selectedDifficulty && (
            <div className="selection-footer">
              <p>
                <span className="live-dot"></span>
                {selectedDifficulty} difficulty selected
              </p>

              <button
                className="continue-button"
                onClick={() =>
                  setNotice(
                    `${selectedDifficulty} difficulty selected! The quiz screen is our next step.`
                  )
                }
              >
                CONTINUE <span>→</span>
              </button>

              {notice && <div className="mode-notice">{notice}</div>}
            </div>
          )}
        </main>
      )}

      <footer>
        <span>LOGORUSH © 2026</span>
        <span>THINK FAST. GUESS SMART.</span>
      </footer>
    </div>
  )
}

export default App
