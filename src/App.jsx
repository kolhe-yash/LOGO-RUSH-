
import { useState, useEffect, useRef } from 'react'
import { database, authReady } from './firebase'
import { ref, set, get, update, onValue, runTransaction } from 'firebase/database'
import './App.css'

import adidasLogo from './assets/logos/adidas.png'
import amazonLogo from './assets/logos/amazon.png'
import appleLogo from './assets/logos/apple.png'
import mcdonaldsLogo from './assets/logos/mcdonalds.png'
import nikeLogo from './assets/logos/nike.png'

const logoQuestions = [
  {
    name: 'Adidas',
    image: adidasLogo,
    hint: 'This sportswear brand is famous for its three stripes.',
  },
  {
    name: 'Amazon',
    image: amazonLogo,
    hint: 'This global online shopping company has a smile-shaped arrow in its logo.',
  },
  {
    name: 'Apple',
    image: appleLogo,
    hint: 'This technology company is known for its iconic bitten fruit logo.',
  },
  {
    name: "McDonald's",
    image: mcdonaldsLogo,
    hint: 'This fast-food chain is famous for its golden arches.',
  },
  {
    name: 'Nike',
    image: nikeLogo,
    hint: 'This sports brand is famous for its Swoosh symbol.',
  },
]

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

const HINT_COST = 50

const DEFAULT_STATS = {
  gamesPlayed: 0,
  totalCoinsEarned: 0,
  totalQuestions: 0,
  totalCorrectAnswers: 0,
  bestAccuracy: 0,
  bestScores: {
    Easy: 0,
    Medium: 0,
    Hard: 0,
  },
}

const ACHIEVEMENTS = [
  {
    id: 'first-victory',
    title: 'First Victory',
    description: 'Get your first correct answer.',
    icon: '🥇',
    isUnlocked: (stats) => stats.totalCorrectAnswers >= 1,
    progress: (stats) => `${Math.min(stats.totalCorrectAnswers, 1)} / 1`,
  },
  {
    id: 'getting-started',
    title: 'Getting Started',
    description: 'Complete 5 logo questions.',
    icon: '🚀',
    isUnlocked: (stats) => stats.totalQuestions >= 5,
    progress: (stats) => `${Math.min(stats.totalQuestions, 5)} / 5`,
  },
  {
    id: 'sharp-shooter',
    title: 'Sharp Shooter',
    description: 'Reach 80% lifetime accuracy after completing at least 5 questions.',
    icon: '🎯',
    isUnlocked: (stats) =>
      stats.totalQuestions >= 5 &&
      (stats.totalCorrectAnswers / stats.totalQuestions) * 100 >= 80,
    progress: (stats) => {
      if (stats.totalQuestions < 5) {
        return `${stats.totalQuestions} / 5 questions`
      }

      const accuracy =
        stats.totalQuestions === 0
          ? 0
          : Math.round(
              (stats.totalCorrectAnswers / stats.totalQuestions) * 100
            )

      return `${accuracy}% / 80% accuracy`
    },
  },
  {
    id: 'coin-collector',
    title: 'Coin Collector',
    description: 'Earn 500 coins in total.',
    icon: '💰',
    isUnlocked: (stats) => stats.totalCoinsEarned >= 500,
    progress: (stats) => `${Math.min(stats.totalCoinsEarned, 500)} / 500`,
  },
  {
    id: 'logo-master',
    title: 'Logo Master',
    description: 'Get 10 correct answers.',
    icon: '👑',
    isUnlocked: (stats) => stats.totalCorrectAnswers >= 10,
    progress: (stats) => `${Math.min(stats.totalCorrectAnswers, 10)} / 10`,
  },
]

function normalizeAnswer(answer) {
  return answer
    .toLowerCase()
    .trim()
    .replace(/[’']/g, '')
}

// Shuffle logos using Fisher-Yates algorithm
function shuffleQuestions(previousName = '') {
  const shuffled = [...logoQuestions]

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }

  if (shuffled.length > 1 && shuffled[0].name === previousName) {
    ;[shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]]
  }

  return shuffled
}

// Load saved player statistics
function loadSavedStats() {
  try {
    const savedStats = localStorage.getItem('logorush-stats')

    if (!savedStats) return DEFAULT_STATS

    const parsedStats = JSON.parse(savedStats)

    return {
      ...DEFAULT_STATS,
      ...parsedStats,
      totalQuestions: Number(parsedStats.totalQuestions) || 0,
      totalCorrectAnswers: Number(parsedStats.totalCorrectAnswers) || 0,
      totalCoinsEarned: Number(parsedStats.totalCoinsEarned) || 0,
      gamesPlayed: Number(parsedStats.gamesPlayed) || 0,
      bestAccuracy: Number(parsedStats.bestAccuracy) || 0,
      bestScores: {
        ...DEFAULT_STATS.bestScores,
        ...(parsedStats.bestScores || {}),
      },
    }
  } catch {
    return DEFAULT_STATS
  }
}

function App() {
  const [screen, setScreen] = useState('home')
  const [selectedMode, setSelectedMode] = useState('')
  const [selectedDifficulty, setSelectedDifficulty] = useState('')
  const [notice, setNotice] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [roomRole, setRoomRole] = useState('')
  const [multiplayerTimeLeft, setMultiplayerTimeLeft] = useState(60)
  const [multiplayerAnswer, setMultiplayerAnswer] = useState('')
  const [multiplayerFeedback, setMultiplayerFeedback] = useState('')
  const [joinRoomCode, setJoinRoomCode] = useState('')
  const [joinPlayerName, setJoinPlayerName] = useState('Player Two')
  const [joinPlayerAvatar, setJoinPlayerAvatar] = useState('🦊')
  const [roomNotice, setRoomNotice] = useState('')
  const [roomLoading, setRoomLoading] = useState(false)
  const [roomData, setRoomData] = useState(null)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [showProfileEditor, setShowProfileEditor] = useState(false)
  const [playerProfile, setPlayerProfile] = useState(() => {
    try {
      const savedProfile = JSON.parse(localStorage.getItem('logorush-profile') || '{}')
      return {
        name: typeof savedProfile.name === 'string' && savedProfile.name.trim()
          ? savedProfile.name
          : 'Player One',
        avatar: typeof savedProfile.avatar === 'string' ? savedProfile.avatar : '😎',
      }
    } catch {
      return { name: 'Player One', avatar: '😎' }
    }
  })
  const [profileNameDraft, setProfileNameDraft] = useState('')
  const playerAvatars = ['😎', '🦊', '🐼', '🐯', '👾', '🤖', '🦁', '🐸', '🐉', '🚀', '⚡', '👑']
  const audioContextRef = useRef(null)
  const musicIntervalRef = useRef(null)

  const [shuffledQuestions, setShuffledQuestions] = useState(logoQuestions)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [attempts, setAttempts] = useState(0)
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState('')
  const [questionNumber, setQuestionNumber] = useState(1)

  // Tracks wrong submissions to replay feedback animations
  const [wrongAnswerCount, setWrongAnswerCount] = useState(0)

  // Persistent coin wallet
  const [coins, setCoins] = useState(() => {
    try {
      const savedCoins = localStorage.getItem('logorush-coins')
      const parsedCoins = Number(savedCoins)

      return savedCoins !== null && Number.isFinite(parsedCoins)
        ? Math.max(0, parsedCoins)
        : 0
    } catch {
      return 0
    }
  })

  // Persistent player statistics
  const [stats, setStats] = useState(loadSavedStats)

  // Newly unlocked achievements waiting to be celebrated
  const [newlyUnlockedAchievements, setNewlyUnlockedAchievements] = useState([])

  // Save player profile
  useEffect(() => {
    try {
      localStorage.setItem('logorush-profile', JSON.stringify(playerProfile))
    } catch {
      // Profile remains available for the current session.
    }
  }, [playerProfile])

  // Save wallet balance
  useEffect(() => {
    try {
      localStorage.setItem('logorush-coins', String(coins))
    } catch {
      // Wallet remains available for the current session.
    }
  }, [coins])

  // Save player statistics
  useEffect(() => {
    try {
      localStorage.setItem('logorush-stats', JSON.stringify(stats))
    } catch {
      // Statistics remain available for the current session.
    }
  }, [stats])

  // Create short synthesized game sounds without external audio files.
  const getAudioContext = () => {
    if (typeof window === 'undefined') return null

    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return null

    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContextClass()
    }

    return audioContextRef.current
  }

  const playTone = (context, frequency, startTime, duration, wave = 'sine', volume = 0.045) => {
    const oscillator = context.createOscillator()
    const gain = context.createGain()

    oscillator.type = wave
    oscillator.frequency.setValueAtTime(frequency, startTime)
    gain.gain.setValueAtTime(0.0001, startTime)
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)

    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(startTime)
    oscillator.stop(startTime + duration + 0.03)
  }

  const playSound = (soundName) => {
    if (!soundEnabled) return

    const context = getAudioContext()
    if (!context) return
    if (context.state === 'suspended') context.resume()

    const sounds = {
      click: [{ note: 440, duration: 0.09, wave: 'sine' }],
      correct: [
        { note: 523.25, duration: 0.13, wave: 'triangle' },
        { note: 659.25, duration: 0.13, wave: 'triangle' },
        { note: 783.99, duration: 0.22, wave: 'triangle' },
      ],
      wrong: [
        { note: 220, duration: 0.16, wave: 'sawtooth' },
        { note: 185, duration: 0.2, wave: 'sawtooth' },
      ],
      failed: [
        { note: 392, duration: 0.16, wave: 'triangle' },
        { note: 329.63, duration: 0.16, wave: 'triangle' },
        { note: 261.63, duration: 0.2, wave: 'triangle' },
        { note: 196, duration: 0.35, wave: 'sawtooth' },
      ],
      achievement: [
        { note: 523.25, duration: 0.13, wave: 'triangle' },
        { note: 659.25, duration: 0.13, wave: 'triangle' },
        { note: 783.99, duration: 0.13, wave: 'triangle' },
        { note: 1046.5, duration: 0.34, wave: 'triangle' },
      ],
    }

    const sequence = sounds[soundName] || sounds.click
    let time = context.currentTime + 0.015

    sequence.forEach((sound) => {
      playTone(context, sound.note, time, sound.duration, sound.wave)
      time += sound.duration * 0.82
    })
  }

  // Gentle looping arpeggio for the game's background music.
  useEffect(() => {
    if (!soundEnabled) {
      if (musicIntervalRef.current) {
        window.clearInterval(musicIntervalRef.current)
        musicIntervalRef.current = null
      }
      return
    }

    const context = getAudioContext()
    if (!context) return
    if (context.state === 'suspended') context.resume()

    const notes = [196, 246.94, 293.66, 246.94, 220, 261.63, 329.63, 261.63]
    let noteIndex = 0

    const playNextMusicNote = () => {
      if (context.state !== 'running') return
      playTone(context, notes[noteIndex % notes.length], context.currentTime + 0.02, 0.62, 'sine', 0.022)
      noteIndex += 1
    }

    playNextMusicNote()
    musicIntervalRef.current = window.setInterval(playNextMusicNote, 680)

    return () => {
      if (musicIntervalRef.current) {
        window.clearInterval(musicIntervalRef.current)
        musicIntervalRef.current = null
      }
    }
  }, [soundEnabled])

  // Hint system
  const [hintUsed, setHintUsed] = useState(false)
  const [hintMessage, setHintMessage] = useState('')

  // Session results
  const [correctAnswers, setCorrectAnswers] = useState(0)
  const [failedQuestions, setFailedQuestions] = useState(0)

  const currentQuestion = shuffledQuestions[questionIndex]

  const roundProgress =
    ((questionIndex + 1) / shuffledQuestions.length) * 100

  const selectedLevel = difficulties.find(
    (difficulty) => difficulty.name === selectedDifficulty
  )

  const totalCompleted = correctAnswers + failedQuestions

  const accuracy =
    totalCompleted === 0
      ? 0
      : Math.round((correctAnswers / totalCompleted) * 100)

  const unlockedAchievements = ACHIEVEMENTS.filter((achievement) =>
    achievement.isUnlocked(stats)
  )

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
      setRoomNotice('')
      setScreen('multiplayer')
    }
  }

  // Listen for live updates to the currently selected Firebase room.
  useEffect(() => {
    if (!roomCode) {
      return undefined
    }

    const roomRef = ref(database, `rooms/${roomCode}`)
    const unsubscribe = onValue(
      roomRef,
      (snapshot) => {
        setRoomData(snapshot.exists() ? snapshot.val() : null)
      },
      (error) => {
        setRoomNotice(`Room connection error: ${error.message}`)
      }
    )

    return () => unsubscribe()
  }, [roomCode])

  // Clear each player's local answer as soon as the shared round changes or is won.
  // Firebase updates arrive on both clients, so this keeps both answer fields in sync.
  useEffect(() => {
    setMultiplayerAnswer('')
    setMultiplayerFeedback('')
  }, [
    roomData?.match?.questionIndex,
    roomData?.match?.roundWinner,
    roomData?.status,
  ])

  // Keep the 60-second round clock synchronized using the host's Firebase start timestamp.
  useEffect(() => {
    if (roomData?.status !== 'playing' || !roomData?.match?.roundStartedAt) {
      return undefined
    }

    const updateClock = () => {
      const elapsed = Math.floor(
        (Date.now() - roomData.match.roundStartedAt) / 1000
      )
      setMultiplayerTimeLeft(Math.max(0, 60 - elapsed))
    }

    updateClock()
    const timerId = window.setInterval(updateClock, 250)
    return () => window.clearInterval(timerId)
  }, [roomData?.status, roomData?.match?.roundStartedAt])

  const startMultiplayerMatch = async () => {
    if (roomRole !== 'host' || !roomCode || !roomData?.guest) {
      setRoomNotice('Your opponent must join before you can start the match.')
      return
    }

    setRoomNotice('')
    setRoomLoading(true)

    try {
      const questionOrder = Array.from({ length: 10 }, () =>
        Math.floor(Math.random() * logoQuestions.length)
      )

      await update(ref(database, `rooms/${roomCode}`), {
        status: 'playing',
        match: {
          startedAt: Date.now(),
          roundStartedAt: Date.now(),
          questionIndex: 0,
          questionOrder,
          scores: { host: 0, guest: 0 },
          roundWinner: null,
        },
      })
    } catch (error) {
      setRoomNotice(`Could not start match: ${error.message}`)
    } finally {
      setRoomLoading(false)
    }
  }

  const createRoom = async () => {
    setRoomLoading(true)
    setRoomNotice('')

    try {
      const user = await authReady
      const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
      let newCode = ''
      let roomExists = true

      while (roomExists) {
        newCode = Array.from(
          { length: 6 },
          () => characters[Math.floor(Math.random() * characters.length)]
        ).join('')
        const existingRoom = await get(ref(database, `rooms/${newCode}`))
        roomExists = existingRoom.exists()
      }

      const newRoom = {
        host: {
          uid: user.uid,
          name: playerProfile.name,
          avatar: playerProfile.avatar,
          ready: true,
        },
        guest: null,
        status: 'waiting',
        createdAt: Date.now(),
      }

      await set(ref(database, `rooms/${newCode}`), newRoom)
      setRoomCode(newCode)
      setRoomRole('host')
      setRoomNotice('Room created! Share the code with your friend.')
    } catch (error) {
      setRoomNotice(`Could not create room: ${error.message}`)
    } finally {
      setRoomLoading(false)
    }
  }

  const joinRoom = async (event) => {
    event.preventDefault()
    const code = joinRoomCode.trim().toUpperCase()

    if (!/^[A-Z0-9]{6}$/.test(code)) {
      setRoomNotice('Enter a valid 6-character room code.')
      return
    }

    if (!joinPlayerName.trim()) {
      setRoomNotice('Please enter your player name.')
      return
    }

    setRoomLoading(true)
    setRoomNotice('')

    try {
      const user = await authReady
      const roomRef = ref(database, `rooms/${code}`)
      const snapshot = await get(roomRef)

      if (!snapshot.exists()) {
        setRoomNotice('Room not found. Check the code and try again.')
        return
      }

      const room = snapshot.val()
      if (room.guest) {
        setRoomNotice('This room already has two players.')
        return
      }

      await update(roomRef, {
        guest: {
          uid: user.uid,
          name: joinPlayerName.trim(),
          avatar: joinPlayerAvatar,
          ready: true,
        },
        status: 'ready',
      })
      setRoomCode(code)
      setRoomRole('guest')
      setRoomNotice('You joined the room successfully!')
    } catch (error) {
      setRoomNotice(`Could not join room: ${error.message}`)
    } finally {
      setRoomLoading(false)
    }
  }

  // Start a new session without resetting wallet
  const startQuiz = () => {
    const newQuestions = shuffleQuestions()

    setShuffledQuestions(newQuestions)
    setQuestionIndex(0)
    setQuestionNumber(1)
    setAttempts(0)
    setAnswer('')
    setResult('')
    setWrongAnswerCount(0)
    setHintUsed(false)
    setHintMessage('')
    setCorrectAnswers(0)
    setFailedQuestions(0)
    setNewlyUnlockedAchievements([])
    setNotice('')
    setScreen('quiz')
  }

  // Use a hint by spending 50 coins
  const useHint = () => {
    if (hintUsed || result === 'correct' || result === 'failed') {
      return
    }

    if (coins < HINT_COST) {
      setHintMessage(
        `Not enough coins! You need ${HINT_COST} coins to use a hint.`
      )
      return
    }

    setCoins((previousCoins) => previousCoins - HINT_COST)
    playSound('click')
    setHintUsed(true)
    setHintMessage(currentQuestion.hint)
  }

  // Check player's answer
  const submitAnswer = (event) => {
    event.preventDefault()

    if (
      !answer.trim() ||
      result === 'correct' ||
      result === 'failed'
    ) {
      return
    }

    if (
      normalizeAnswer(answer) ===
      normalizeAnswer(currentQuestion.name)
    ) {
      setResult('correct')
      playSound('correct')
      setCorrectAnswers((previous) => previous + 1)

      setCoins((previousCoins) => {
        const reward = selectedLevel?.coins ?? 0
        return previousCoins + reward
      })
    } else {
      const newAttempts = attempts + 1

      setAttempts(newAttempts)
      setWrongAnswerCount((previous) => previous + 1)
      setAnswer('') // Clear the input after every wrong guess
      playSound(newAttempts >= 5 ? 'failed' : 'wrong')

      if (newAttempts >= 5) {
        setResult('failed')
        setFailedQuestions((previous) => previous + 1)
      } else {
        setResult('incorrect')
      }
    }
  }

  // Move to next question
  const nextQuestion = () => {
    if (questionIndex === shuffledQuestions.length - 1) {
      const newQuestions = shuffleQuestions(currentQuestion.name)

      setShuffledQuestions(newQuestions)
      setQuestionIndex(0)
    } else {
      setQuestionIndex((previous) => previous + 1)
    }

    playSound('click')
    setQuestionNumber((previous) => previous + 1)
    setAttempts(0)
    setAnswer('')
    setResult('')
    setWrongAnswerCount(0)
    setHintUsed(false)
    setHintMessage('')
  }

  // Save session statistics and detect newly unlocked achievements
  const finishSession = () => {
    const sessionCoinsEarned =
      correctAnswers * (selectedLevel?.coins ?? 0)

    const updatedStats = {
      ...stats,

      gamesPlayed:
        stats.gamesPlayed + (totalCompleted > 0 ? 1 : 0),

      totalCoinsEarned:
        stats.totalCoinsEarned + sessionCoinsEarned,

      totalQuestions:
        stats.totalQuestions + totalCompleted,

      totalCorrectAnswers:
        stats.totalCorrectAnswers + correctAnswers,

      bestAccuracy:
        totalCompleted > 0
          ? Math.max(stats.bestAccuracy, accuracy)
          : stats.bestAccuracy,

      bestScores: {
        ...stats.bestScores,

        [selectedDifficulty]: Math.max(
          stats.bestScores[selectedDifficulty] ?? 0,
          sessionCoinsEarned
        ),
      },
    }

    const newlyUnlocked = ACHIEVEMENTS.filter(
      (achievement) =>
        !achievement.isUnlocked(stats) &&
        achievement.isUnlocked(updatedStats)
    )

    setStats(updatedStats)
    setNewlyUnlockedAchievements(newlyUnlocked)
    if (newlyUnlocked.length > 0) playSound('achievement')
    setScreen('results')
  }

  const playAgain = () => {
    startQuiz()
  }

  // Return to menu without losing wallet or statistics
  const returnToMainMenu = () => {
    setScreen('home')
    setSelectedMode('')
    setSelectedDifficulty('')
    setShuffledQuestions(logoQuestions)
    setQuestionIndex(0)
    setQuestionNumber(1)
    setAttempts(0)
    setAnswer('')
    setResult('')
    setWrongAnswerCount(0)
    setHintUsed(false)
    setHintMessage('')
    setCorrectAnswers(0)
    setFailedQuestions(0)
    setNotice('')
  }

  return (
    <div className="app">
      <nav className="navbar">
        <div className="brand">
          <span className="brand-icon">⚡</span>
          LogoRush
        </div>
        <div className="nav-tag">THE ULTIMATE LOGO CHALLENGE</div>
        <button
          type="button"
          onClick={() => {
            setProfileNameDraft(playerProfile.name)
            setShowProfileEditor(true)
          }}
          style={{
            padding: '9px 13px',
            borderRadius: '10px',
            border: '1px solid rgba(168, 85, 247, 0.55)',
            background: 'rgba(255,255,255,0.04)',
            color: '#f3e8ff',
            fontWeight: 800,
            fontSize: '12px',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {playerProfile.avatar} PROFILE
        </button>
        <button
          type="button"
          onClick={() => setSoundEnabled((previous) => !previous)}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Turn sound off' : 'Turn sound on'}
          style={{
            padding: '9px 13px',
            borderRadius: '10px',
            border: '1px solid rgba(168, 85, 247, 0.55)',
            background: soundEnabled ? 'rgba(147, 51, 234, 0.22)' : 'rgba(255,255,255,0.04)',
            color: '#e9d5ff',
            fontWeight: 800,
            fontSize: '12px',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {soundEnabled ? '🔊 SOUND ON' : '🔇 SOUND OFF'}
        </button>
      </nav>

      {showProfileEditor && (
        <div
          role="presentation"
          onClick={() => setShowProfileEditor(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 1100, display: 'flex',
            alignItems: 'center', justifyContent: 'center', padding: '20px',
            background: 'rgba(5, 4, 12, 0.84)', backdropFilter: 'blur(8px)',
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-editor-title"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: '100%', maxWidth: '460px', padding: '28px 24px',
              borderRadius: '22px', border: '1px solid rgba(168, 85, 247, 0.65)',
              background: 'linear-gradient(145deg, #211331, #100d1b)',
              boxShadow: '0 0 55px rgba(147, 51, 234, 0.25)', color: '#fff',
            }}
          >
            <div style={{ textAlign: 'center', fontSize: '46px' }}>{playerProfile.avatar}</div>
            <p style={{ margin: '8px 0 5px', textAlign: 'center', color: '#c084fc', fontSize: '11px', fontWeight: 800, letterSpacing: '2px' }}>
              PLAYER IDENTITY
            </p>
            <h2 id="profile-editor-title" style={{ margin: '0 0 22px', textAlign: 'center', fontSize: '25px' }}>
              Customize your profile
            </h2>
            <label htmlFor="player-name" style={{ display: 'block', marginBottom: '8px', color: '#d8cde5', fontSize: '13px', fontWeight: 700 }}>
              PLAYER NAME
            </label>
            <input
              id="player-name"
              type="text"
              maxLength={18}
              value={profileNameDraft}
              onChange={(event) => setProfileNameDraft(event.target.value)}
              placeholder="Enter your player name"
              style={{
                width: '100%', boxSizing: 'border-box', padding: '13px 14px',
                borderRadius: '11px', border: '1px solid rgba(192,132,252,0.4)',
                background: 'rgba(255,255,255,0.06)', color: '#fff', outline: 'none',
                fontSize: '15px', marginBottom: '20px',
              }}
            />
            <p style={{ margin: '0 0 11px', color: '#d8cde5', fontSize: '13px', fontWeight: 700 }}>
              CHOOSE YOUR AVATAR
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '9px' }}>
              {playerAvatars.map((avatar) => (
                <button
                  key={avatar}
                  type="button"
                  aria-label={`Choose ${avatar} avatar`}
                  aria-pressed={playerProfile.avatar === avatar}
                  onClick={() => setPlayerProfile((previous) => ({ ...previous, avatar }))}
                  style={{
                    minWidth: 0, padding: '10px 3px', borderRadius: '11px',
                    border: playerProfile.avatar === avatar
                      ? '2px solid #c084fc' : '1px solid rgba(255,255,255,0.13)',
                    background: playerProfile.avatar === avatar
                      ? 'rgba(147,51,234,0.25)' : 'rgba(255,255,255,0.045)',
                    fontSize: '24px', cursor: 'pointer',
                  }}
                >
                  {avatar}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '24px' }}>
              <button
                type="button"
                onClick={() => setShowProfileEditor(false)}
                style={{ flex: 1, padding: '13px', borderRadius: '11px', border: '1px solid rgba(255,255,255,0.18)', background: 'rgba(255,255,255,0.06)', color: '#eee', fontWeight: 800, cursor: 'pointer' }}
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={() => {
                  const cleanName = profileNameDraft.trim().slice(0, 18)
                  if (!cleanName) return
                  setPlayerProfile((previous) => ({ ...previous, name: cleanName }))
                  setShowProfileEditor(false)
                }}
                disabled={!profileNameDraft.trim()}
                style={{ flex: 1, padding: '13px', borderRadius: '11px', border: '1px solid #a855f7', background: 'linear-gradient(90deg, #7e22ce, #9333ea)', color: '#fff', fontWeight: 900, cursor: 'pointer', opacity: profileNameDraft.trim() ? 1 : 0.5 }}
              >
                SAVE PROFILE ✓
              </button>
            </div>
          </section>
        </div>
      )}

      {newlyUnlockedAchievements.length > 0 && (
        <div
          role="presentation"
          onClick={() => setNewlyUnlockedAchievements([])}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            background: 'rgba(5, 4, 12, 0.82)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="achievement-popup-title"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '460px',
              maxHeight: '80vh',
              overflowY: 'auto',
              padding: '30px 24px',
              borderRadius: '22px',
              border: '1px solid rgba(168, 85, 247, 0.7)',
              background: 'linear-gradient(145deg, #211331, #100d1b)',
              boxShadow: '0 0 55px rgba(147, 51, 234, 0.28)',
              textAlign: 'center',
              color: '#fff',
            }}
          >
            <div
              aria-hidden="true"
              style={{ fontSize: '48px', marginBottom: '10px' }}
            >
              🏆
            </div>

            <p
              style={{
                margin: '0 0 8px',
                color: '#c084fc',
                fontSize: '12px',
                fontWeight: 800,
                letterSpacing: '2px',
              }}
            >
              ACHIEVEMENT UNLOCKED
            </p>

            <h2
              id="achievement-popup-title"
              style={{ margin: '0 0 20px', fontSize: '27px' }}
            >
              {newlyUnlockedAchievements.length === 1
                ? 'You did it!'
                : `${newlyUnlockedAchievements.length} achievements unlocked!`}
            </h2>

            <div style={{ display: 'grid', gap: '12px' }}>
              {newlyUnlockedAchievements.map((achievement) => (
                <div
                  key={achievement.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    padding: '15px',
                    borderRadius: '14px',
                    border: '1px solid rgba(192, 132, 252, 0.35)',
                    background: 'rgba(168, 85, 247, 0.1)',
                    textAlign: 'left',
                  }}
                >
                  <span aria-hidden="true" style={{ fontSize: '34px' }}>
                    {achievement.icon}
                  </span>

                  <div>
                    <strong style={{ display: 'block', marginBottom: '4px' }}>
                      {achievement.title}
                    </strong>
                    <span style={{ color: '#c8bfd5', fontSize: '13px' }}>
                      {achievement.description}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="continue-button"
              onClick={() => setNewlyUnlockedAchievements([])}
              style={{ marginTop: '24px', width: '100%' }}
            >
              AWESOME! CONTINUE →
            </button>
          </section>
        </div>
      )}

      {/* HOME SCREEN */}
      {screen === 'home' ? (
        <main className="hero">
          <div className="hero-content">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', marginBottom: '22px', padding: '9px 14px', borderRadius: '999px', border: '1px solid rgba(192,132,252,0.3)', background: 'rgba(147,51,234,0.09)' }}>
              <span style={{ fontSize: '24px' }}>{playerProfile.avatar}</span>
              <span style={{ color: '#e9d5ff', fontSize: '13px', fontWeight: 800 }}>WELCOME, {playerProfile.name.toUpperCase()}</span>
            </div>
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

            <div className="home-actions">
              <button
                className="play-button"
                onClick={() => setScreen('modes')}
              >
                START PLAYING <span>→</span>
              </button>

              <button
                className="leaderboard-button"
                onClick={() => setScreen('leaderboard')}
              >
                🏆 VIEW LEADERBOARD
              </button>
            </div>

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

        /* GAME MODE SCREEN */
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

      ) : screen === 'difficulty' ? (

        /* DIFFICULTY SCREEN */
        <main className="difficulty-screen">
          <button
            className="back-button"
            onClick={() => {
              setScreen('modes')
              setSelectedDifficulty('')
              setNotice('')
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

              <button className="continue-button" onClick={startQuiz}>
                START QUIZ <span>→</span>
              </button>
            </div>
          )}
        </main>

      ) : screen === 'leaderboard' ? (

        /* PERSONAL LEADERBOARD SCREEN */
        <main className="leaderboard-screen">
          <button
            className="back-button"
            onClick={() => setScreen('home')}
          >
            ← BACK TO HOME
          </button>

          <div className="results-heading">
            <div className="eyebrow">
              <span className="live-dot"></span>
              YOUR PERSONAL RECORDS
            </div>

            <h1>
              THE LOGO
              <br />
              <span>CHAMPION</span>
            </h1>

            <p className="description">
              {playerProfile.avatar} {playerProfile.name}'s progress, achievements and best performances.
            </p>
          </div>

          <div className="leaderboard-overview">
            <div className="leaderboard-stat">
              <span>🎮</span>
              <strong>{stats.gamesPlayed}</strong>
              <small>GAMES PLAYED</small>
            </div>

            <div className="leaderboard-stat">
              <span>🪙</span>
              <strong>{stats.totalCoinsEarned}</strong>
              <small>TOTAL COINS EARNED</small>
            </div>

            <div className="leaderboard-stat">
              <span>🎯</span>
              <strong>{stats.bestAccuracy}%</strong>
              <small>BEST ACCURACY</small>
            </div>
          </div>

          <h2 className="leaderboard-section-title">
            🏆 BEST SCORES BY DIFFICULTY
          </h2>

          <div className="leaderboard-levels">
            {difficulties.map((difficulty) => (
              <div
                className="leaderboard-level-card"
                key={difficulty.name}
              >
                <span className="leaderboard-level-icon">
                  {difficulty.icon}
                </span>

                <div className="leaderboard-level-info">
                  <h3>{difficulty.name}</h3>
                  <small>{difficulty.level}</small>
                </div>

                <strong>
                  {stats.bestScores[difficulty.name] ?? 0}
                  <small> COINS</small>
                </strong>
              </div>
            ))}
          </div>

          <h2 className="leaderboard-section-title">
            🏅 ACHIEVEMENTS ({unlockedAchievements.length}/{ACHIEVEMENTS.length} UNLOCKED)
          </h2>

          <div
            className="achievement-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '16px',
              marginBottom: '28px',
            }}
          >
            {ACHIEVEMENTS.map((achievement) => {
              const isUnlocked = achievement.isUnlocked(stats)

              return (
                <div
                  key={achievement.id}
                  className={`achievement-card ${
                    isUnlocked ? 'unlocked' : 'locked'
                  }`}
                  style={{
                    border: isUnlocked
                      ? '1px solid rgba(34, 197, 94, 0.55)'
                      : '1px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: '14px',
                    padding: '18px',
                    background: isUnlocked
                      ? 'rgba(34, 197, 94, 0.08)'
                      : 'rgba(255, 255, 255, 0.035)',
                    opacity: isUnlocked ? 1 : 0.65,
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '34px', marginBottom: '10px' }}>
                    {isUnlocked ? achievement.icon : '🔒'}
                  </div>

                  <h3 style={{ margin: '0 0 8px' }}>
                    {achievement.title}
                  </h3>

                  <p
                    style={{
                      minHeight: '42px',
                      margin: '0 0 12px',
                      fontSize: '13px',
                      lineHeight: 1.5,
                    }}
                  >
                    {achievement.description}
                  </p>

                  <small
                    style={{
                      color: isUnlocked ? '#4ade80' : 'inherit',
                      fontWeight: 700,
                    }}
                  >
                    {isUnlocked ? 'UNLOCKED ✓' : 'LOCKED'}
                  </small>

                  <div style={{ marginTop: '8px', fontSize: '12px' }}>
                    {isUnlocked ? 'Completed' : achievement.progress(stats)}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="leaderboard-wallet">
            <span>💰</span>
            <div>
              <small>CURRENT WALLET BALANCE</small>
              <strong>{coins} COINS</strong>
            </div>
          </div>

          <div className="leaderboard-actions">
            <button
              className="continue-button"
              onClick={() => setScreen('modes')}
            >
              PLAY AGAIN →
            </button>

            <button
              className="main-menu-button"
              onClick={() => setScreen('home')}
            >
              MAIN MENU
            </button>
          </div>
        </main>

      ) : screen === 'quiz' ? (

        /* QUIZ SCREEN */
        <main className="quiz-screen">
          <div className="quiz-topbar">
            <span>QUESTION {questionNumber}</span>
            <span>ATTEMPTS: {attempts}/5</span>
          </div>

          <div className="progress-section">
            <div className="progress-label">
              <span>ROUND PROGRESS</span>
              <span>
                {questionIndex + 1} / {shuffledQuestions.length}
              </span>
            </div>

            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${roundProgress}%` }}
              ></div>
            </div>
          </div>

          <div className="quiz-stats">
            <span>LEVEL: {selectedDifficulty.toUpperCase()}</span>
            <span>🪙 {coins} COINS</span>
          </div>

          <div className="quiz-logo-box">
            <img
              src={currentQuestion.image}
              alt="Guess the brand logo"
              className="quiz-logo"
            />
          </div>

          <div className="hint-section">
            <button
              type="button"
              className="hint-button"
              onClick={useHint}
              disabled={
                hintUsed ||
                result === 'correct' ||
                result === 'failed'
              }
            >
              💡 {hintUsed ? 'HINT USED' : `USE HINT - ${HINT_COST} COINS`}
            </button>

            {hintMessage && (
              <div
                className={`hint-message ${
                  hintUsed ? 'hint-revealed' : 'hint-warning'
                }`}
              >
                {hintUsed ? '💡 HINT: ' : '⚠️ '}
                {hintMessage}
              </div>
            )}
          </div>

          <form onSubmit={submitAnswer} className="answer-form">
            <label htmlFor="brand-answer">YOUR ANSWER</label>

            <input
              key={wrongAnswerCount}
              id="brand-answer"
              type="text"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder="Type brand name here..."
              className={result === 'incorrect' ? 'wrong-answer-input' : ''}
              disabled={result === 'correct' || result === 'failed'}
              autoComplete="off"
            />

            <button
              className="submit-answer"
              type="submit"
              disabled={
                !answer.trim() ||
                result === 'correct' ||
                result === 'failed'
              }
            >
              SUBMIT ANSWER →
            </button>
          </form>

          {result === 'correct' && (
            <div
              className={`quiz-feedback success victory-celebration victory-${selectedDifficulty.toLowerCase()}`}
              role="status"
              aria-live="polite"
            >
              <div className="celebration-effects" aria-hidden="true">
                {selectedDifficulty === 'Easy' && (
                  <>
                    <span>⭐</span><span>✨</span><span>🎉</span><span>⭐</span>
                    <span>✨</span><span>🎊</span><span>⭐</span><span>✨</span>
                  </>
                )}

                {selectedDifficulty === 'Medium' && (
                  <>
                    <span>🪙</span><span>💰</span><span>✨</span><span>🪙</span>
                    <span>💛</span><span>🪙</span><span>✨</span><span>💰</span>
                  </>
                )}

                {selectedDifficulty === 'Hard' && (
                  <>
                    <span>⚡</span><span>🔥</span><span>💥</span><span>⚡</span>
                    <span>👑</span><span>🔥</span><span>💥</span><span>⚡</span>
                  </>
                )}
              </div>

              <div className="celebration-message">
                <span className="celebration-title">
                  {selectedDifficulty === 'Easy' && 'NICE ONE!'}
                  {selectedDifficulty === 'Medium' && 'GREAT JOB!'}
                  {selectedDifficulty === 'Hard' && 'LEGENDARY!'}
                </span>

                <span className="celebration-reward">
                  CORRECT! +{selectedLevel?.coins ?? 0} COINS
                </span>
              </div>
            </div>
          )}

          {result === 'incorrect' && (
            <div
              key={wrongAnswerCount}
              className="quiz-feedback incorrect wrong-feedback"
              role="alert"
            >
              <strong>❌ NOT QUITE!</strong>
              <p>That's not the correct brand. Try again!</p>
              <small>{5 - attempts} attempts remaining.</small>
            </div>
          )}

          {result === 'failed' && (
            <div className="quiz-feedback failed failure-celebration">
              <div className="failure-icon">💔</div>

              <h2>GAME OVER!</h2>

              <p>You have used all 5 attempts.</p>

              <div className="correct-answer-reveal">
                <small>THE CORRECT ANSWER WAS</small>
                <strong>{currentQuestion.name}</strong>
              </div>

              <p className="failure-message">
                Don't give up! The next logo is waiting for you.
              </p>
            </div>
          )}

          {!result && (
            <div className="quiz-feedback">
              {5 - attempts} attempts remaining. Make every guess count!
            </div>
          )}

          <div className="quiz-actions">
            {(result === 'correct' || result === 'failed') && (
              <button
                className="continue-button"
                onClick={nextQuestion}
              >
                NEXT QUESTION →
              </button>
            )}

            <button
              className="main-menu-button"
              onClick={finishSession}
            >
              FINISH SESSION
            </button>
          </div>
        </main>

      ) : screen === 'multiplayer' && ['playing', 'finished'].includes(roomData?.status) ? (
        <main className="multiplayer-screen multiplayer-match-screen">
          <div className="multiplayer-match-topbar">
            <span className="live-dot"></span> LIVE MULTIPLAYER MATCH
            <span className="match-room-code">ROOM {roomCode}</span>
          </div>
          <div className="mode-heading multiplayer-heading">
            <div className="eyebrow">⚔️ BATTLE IN PROGRESS</div>
            <h1>LOGO<span>RUSH</span></h1>
            <p className="description">Type the brand name before your opponent!</p>
          </div>
          <div className="multiplayer-match-stats">
            <div><strong>10</strong><span>QUESTIONS</span></div>
            <div className={multiplayerTimeLeft <= 10 ? 'timer-warning' : ''}><strong>{multiplayerTimeLeft}s</strong><span>ROUND TIMER</span></div>
            <div><strong>+10</strong><span>POINTS PER LOGO</span></div>
          </div>
          <section className="multiplayer-live-card">
            <div className="multiplayer-score-row">
              <div className="multiplayer-player-score">
                <span>{roomData?.host?.avatar || '👤'}</span>
                <div><strong>{roomData?.host?.name || 'Host'}</strong><small>HOST</small></div>
                <b>{roomData?.match?.scores?.host || 0}</b>
              </div>
              <div className="versus-label">VS</div>
              <div className="multiplayer-player-score guest-score">
                <span>{roomData?.guest?.avatar || '👤'}</span>
                <div><strong>{roomData?.guest?.name || 'Guest'}</strong><small>GUEST</small></div>
                <b>{roomData?.match?.scores?.guest || 0}</b>
              </div>
            </div>
            {(() => {
              const match = roomData?.match || {}
              const round = Number(match.questionIndex || 0)
              const logoIndex = match.questionOrder?.[round] ?? 0
              const question = logoQuestions[logoIndex] || logoQuestions[0]
              const winner = match.roundWinner
              const matchFinished = round >= 10 || roomData?.status === 'finished'
              return <>
                <div className="multiplayer-round-label">ROUND {Math.min(round + 1, 10)} / 10 {winner ? '· ROUND COMPLETE' : '· GUESS NOW'}</div>
                <div className="multiplayer-logo-preview">
                  {matchFinished ? <div className="multiplayer-finished">🏆 MATCH COMPLETE</div> : <img src={question.image} alt="Logo to guess" />}
                  <p>LOGO CHALLENGE</p>
                </div>
                {!matchFinished && !winner && multiplayerTimeLeft > 0 && (
                  <form className="multiplayer-answer-form" onSubmit={async (event) => {
                    event.preventDefault()
                    const typed = multiplayerAnswer.trim()
                    if (!typed) return
                    if (normalizeAnswer(typed) !== normalizeAnswer(question.name)) {
                      setMultiplayerFeedback('Not quite — try again!')
                      setMultiplayerAnswer('')
                      return
                    }
                    try {
                      const matchRef = ref(database, `rooms/${roomCode}/match`)
                      const outcome = await runTransaction(matchRef, (current) => {
                        if (!current || current.roundWinner || current.questionIndex !== round) return
                        const updatedScores = { ...(current.scores || { host: 0, guest: 0 }) }
                        updatedScores[roomRole] = (updatedScores[roomRole] || 0) + 10
                        return { ...current, scores: updatedScores, roundWinner: roomRole, roundWinnerName: roomRole === 'host' ? roomData.host.name : roomData.guest.name }
                      })
                      if (outcome.committed) setMultiplayerFeedback('Correct! +10 points 🎉')
                      else setMultiplayerFeedback('Your opponent answered first!')
                      setMultiplayerAnswer('')
                    } catch (error) {
                      setMultiplayerFeedback(`Could not submit answer: ${error.message}`)
                    }
                  }}>
                    <label htmlFor="multiplayer-answer">YOUR GUESS</label>
                    <div className="multiplayer-answer-row">
                      <input id="multiplayer-answer" type="text" value={multiplayerAnswer} onChange={(event) => setMultiplayerAnswer(event.target.value)} placeholder="Type brand name..." autoComplete="off" disabled={!!winner || multiplayerTimeLeft <= 0} />
                      <button type="submit" disabled={!multiplayerAnswer.trim() || !!winner || multiplayerTimeLeft <= 0}>SUBMIT →</button>
                    </div>
                    <p className="multiplayer-feedback">{multiplayerFeedback || 'First player to answer correctly wins this round.'}</p>
                  </form>
                )}
                {(winner || multiplayerTimeLeft <= 0) && !matchFinished && (
                  <div className="multiplayer-round-result">
                    <p>{winner ? `${match.roundWinnerName || (winner === 'host' ? roomData.host.name : roomData.guest.name)} wins this round! +10 points` : 'Time is up! No points this round.'}</p>
                    {roomRole === 'host' ? (
                      <button type="button" className="continue-button" onClick={async () => {
                        const nextRound = round + 1
                        try {
                          if (nextRound >= 10) {
                            await update(ref(database, `rooms/${roomCode}`), { status: 'finished' })
                          } else {
                            await update(ref(database, `rooms/${roomCode}/match`), { questionIndex: nextRound, roundStartedAt: Date.now(), roundWinner: null, roundWinnerName: null })
                          }
                          setMultiplayerAnswer('')
                          setMultiplayerFeedback('')
                        } catch (error) { setMultiplayerFeedback(`Could not continue: ${error.message}`) }
                      }}>{round === 9 ? 'FINISH MATCH →' : 'NEXT ROUND →'}</button>
                    ) : <small>Waiting for the host to continue...</small>}
                  </div>
                )}
                {matchFinished && (
                  <div className="multiplayer-round-result">
                    <h2>{(match.scores?.host || 0) === (match.scores?.guest || 0) ? 'IT’S A DRAW!' : (match.scores?.host || 0) > (match.scores?.guest || 0) ? `${roomData.host.name} WINS! 🏆` : `${roomData.guest.name} WINS! 🏆`}</h2>
                    <p>Final score: {match.scores?.host || 0} – {match.scores?.guest || 0}</p>
                    <button type="button" className="continue-button" onClick={() => { setRoomCode(''); setRoomRole(''); setRoomData(null); setScreen('multiplayer') }}>BACK TO LOBBY</button>
                  </div>
                )}
              </>
            })()}
          </section>
        </main>

      ) : screen === 'multiplayer' ? (

        /* MULTIPLAYER LOBBY */
        <main className="multiplayer-screen">
          <button
            className="back-button"
            onClick={() => {
              setScreen('modes')
              setRoomCode('')
              setRoomRole('')
              setJoinRoomCode('')
              setRoomNotice('')
            }}
          >
            ← BACK TO MODES
          </button>

          <div className="mode-heading multiplayer-heading">
            <div className="eyebrow">
              <span className="live-dot"></span>
              CHALLENGE A FRIEND
            </div>
            <h1>
              TWO PLAYER
              <br />
              <span>BATTLE ARENA</span>
            </h1>
            <p className="description">
              Create a private room or enter a friend's room code to get ready for the logo battle.
            </p>
          </div>

          <div className="multiplayer-rules">
            <div><strong>10</strong><span>QUESTIONS</span></div>
            <div><strong>60s</strong><span>PER QUESTION</span></div>
            <div><strong>+10</strong><span>POINTS PER LOGO</span></div>
          </div>

          <div className="multiplayer-options">
            <section className="multiplayer-card">
              <div className="lobby-card-icon">⚔️</div>
              <span className="mode-number">HOST A MATCH</span>
              <h2>Create Private Room</h2>
              <p>Start a new room and invite your friend with a unique room code.</p>
              <button className="continue-button lobby-action" onClick={createRoom} disabled={roomLoading}>
                {roomLoading ? 'PLEASE WAIT...' : roomCode ? 'GENERATE NEW ROOM' : 'CREATE ROOM'} <span>→</span>
              </button>
              {roomCode && (
                <div className="room-created-panel">
                  <small>YOUR ROOM CODE</small>
                  <strong className="room-code-display">{roomCode}</strong>
                  <p>Share this code with your opponent.</p>
                  <div className="waiting-status"><span className="live-dot"></span> {roomData?.guest ? 'Opponent connected — both players are ready!' : 'Waiting for opponent...'}</div>
                  <div className="waiting-player-row">
                    <span className="waiting-avatar">{roomData?.host?.avatar || '👤'}</span>
                    <div><strong>{roomData?.host?.name || 'Host'}</strong><small>HOST · READY</small></div>
                    <span className="ready-check">✓</span>
                  </div>
                  <div className="waiting-player-row opponent-slot">
                    <span className="waiting-avatar">{roomData?.guest?.avatar || '👤'}</span>
                    <div><strong>{roomData?.guest?.name || 'Opponent'}</strong><small>{roomData?.guest ? 'CONNECTED · READY' : 'WAITING TO JOIN'}</small></div>
                    <span className={roomData?.guest ? 'ready-check' : 'waiting-dash'}>{roomData?.guest ? '✓' : '—'}</span>
                  </div>
                  {roomRole === 'host' && (
                    <button
                      className="continue-button lobby-action start-match-button"
                      onClick={startMultiplayerMatch}
                      disabled={!roomData?.guest || roomLoading}
                    >
                      {roomLoading ? 'STARTING MATCH...' : roomData?.guest ? 'START MATCH' : 'WAITING FOR OPPONENT'} <span>→</span>
                    </button>
                  )}
                  {roomRole === 'guest' && (
                    <div className="guest-waiting-message">✓ YOU'RE READY · WAITING FOR HOST TO START</div>
                  )}
                </div>
              )}
            </section>

            <section className="multiplayer-card">
              <div className="lobby-card-icon">🎮</div>
              <span className="mode-number">JOIN A MATCH</span>
              <h2>Join Room</h2>
              <p>Already have an invite? Enter the six-character code shared by your friend.</p>
              <form className="join-room-form" onSubmit={joinRoom}>
                <label htmlFor="join-room-code">ROOM CODE</label>
                <input
                  id="join-room-code"
                  type="text"
                  maxLength={6}
                  value={joinRoomCode}
                  onChange={(event) => setJoinRoomCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="E.G. A7K9PX"
                  autoComplete="off"
                />
                <label htmlFor="join-player-name">YOUR PLAYER NAME</label>
                <input
                  id="join-player-name"
                  className="player-name-input"
                  type="text"
                  maxLength={18}
                  value={joinPlayerName}
                  onChange={(event) => setJoinPlayerName(event.target.value)}
                  placeholder="Enter your name"
                  autoComplete="nickname"
                />
                <label>CHOOSE YOUR AVATAR</label>
                <div className="join-avatar-picker" role="group" aria-label="Choose your avatar">
                  {playerAvatars.map((avatar) => (
                    <button
                      className={`join-avatar-option ${joinPlayerAvatar === avatar ? 'selected' : ''}`}
                      type="button"
                      key={avatar}
                      onClick={() => setJoinPlayerAvatar(avatar)}
                      aria-pressed={joinPlayerAvatar === avatar}
                      aria-label={`Choose ${avatar} avatar`}
                    >
                      {avatar}
                    </button>
                  ))}
                </div>
                <button className="continue-button lobby-action" type="submit" disabled={roomLoading}>
                  {roomLoading ? 'CONNECTING...' : 'JOIN ROOM'} <span>→</span>
                </button>
              </form>
              <div className="lobby-note">Room codes connect through Firebase Realtime Database. Both players will see live lobby updates.</div>
            </section>
          </div>

          {roomNotice && <div className="room-notice">{roomNotice}</div>}
          <div className="multiplayer-footer-note">NO HINTS · NO LIFELINES · JUST YOU AND YOUR FRIEND</div>
        </main>

      ) : (

        /* RESULTS SCREEN */
        <main className="results-screen">
          <div className="results-heading">
            <div className="eyebrow">
              <span className="live-dot"></span>
              SESSION COMPLETED
            </div>

            <h1>
              YOUR GAME
              <br />
              <span>RESULTS</span>
            </h1>

            <p className="description">
              Here's how you performed in this LogoRush session.
            </p>
          </div>

          <div className="results-level">
            DIFFICULTY: {selectedDifficulty.toUpperCase()}
          </div>

          <div className="results-grid">
            <div className="result-card">
              <span className="result-icon">📋</span>
              <strong>{totalCompleted}</strong>
              <small>TOTAL QUESTIONS</small>
            </div>

            <div className="result-card correct-result">
              <span className="result-icon">🎯</span>
              <strong>{correctAnswers}</strong>
              <small>CORRECT ANSWERS</small>
            </div>

            <div className="result-card failed-result">
              <span className="result-icon">❌</span>
              <strong>{failedQuestions}</strong>
              <small>FAILED QUESTIONS</small>
            </div>

            <div className="result-card accuracy-result">
              <span className="result-icon">📊</span>
              <strong>{accuracy}%</strong>
              <small>ACCURACY</small>
            </div>
          </div>

          <div className="total-coins-card">
            <span>🪙</span>
            <div>
              <small>COINS REMAINING</small>
              <strong>{coins}</strong>
            </div>
          </div>

          <div className="results-message">
            {totalCompleted === 0
              ? "You haven't completed any questions yet. Try again!"
              : accuracy >= 80
                ? 'Amazing performance! You are a true Logo Master! 🏆'
                : accuracy >= 50
                  ? 'Good effort! Keep practicing and improve your score! ⚡'
                  : 'Keep learning your brands. Your next attempt can be better! 💪'}
          </div>

          <div className="results-actions">
            <button className="continue-button" onClick={playAgain}>
              PLAY AGAIN ↻
            </button>

            <button
              className="main-menu-button"
              onClick={returnToMainMenu}
            >
              MAIN MENU
            </button>
          </div>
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
