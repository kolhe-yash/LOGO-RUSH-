
import './App.css'

function App() {
  return (
    <div className="app">
      <nav className="navbar">
        <div className="brand">
          <span className="brand-icon">⚡</span>
          LogoRush
        </div>

        <div className="nav-tag">THE ULTIMATE LOGO CHALLENGE</div>
      </nav>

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

          <button className="play-button">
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

      <footer>
        <span>LOGORUSH © 2026</span>
        <span>THINK FAST. GUESS SMART.</span>
      </footer>
    </div>
  )
}

export default App
