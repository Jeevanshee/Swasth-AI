import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { Wind, Play, Pause, Gamepad2, Brain, Sparkles, Star } from 'lucide-react';
import './MentalHealth.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const MOODS = [
    { label: 'Happy', emoji: '😊', color: '#4ade80' },
    { label: 'Calm', emoji: '😌', color: '#60a5fa' },
    { label: 'Anxious', emoji: '😰', color: '#fb923c' },
    { label: 'Sad', emoji: '😔', color: '#94a3b8' },
    { label: 'Stressed', emoji: '😫', color: '#f87171' },
];

const MentalHealth = () => {
    const [selectedMood, setSelectedMood] = useState(null);
    const [isBreathing, setIsBreathing] = useState(false);
    const [breathText, setBreathText] = useState('Ready?');

    const handleMoodSelect = async (moodLabel) => {
        setSelectedMood(moodLabel);
        const token = localStorage.getItem('token');
        if (token) {
            try {
                await axios.post('http://localhost:8000/api/mood_logs', 
                    { mood: moodLabel }, 
                    { headers: { Authorization: `Bearer ${token}` } }
                );
            } catch (err) {
                console.error("Failed to save mood log", err);
            }
        }
    };

    const circleVariants = {
        idle: { scale: 1, opacity: 0.5 },
        inhale: { scale: 1.5, opacity: 0.8, transition: { duration: 4, ease: "easeInOut" } },
        hold: { scale: 1.5, opacity: 1, transition: { duration: 2 } },
        exhale: { scale: 1, opacity: 0.5, transition: { duration: 4, ease: "easeInOut" } },
    };

    const [breathState, setBreathState] = useState('idle');

    useEffect(() => {
        let timer;
        if (isBreathing) {
            const cycle = async () => {
                setBreathState('inhale');
                setBreathText('Inhale...');
                await new Promise(r => setTimeout(r, 4000));

                setBreathState('hold');
                setBreathText('Hold...');
                await new Promise(r => setTimeout(r, 2000));

                setBreathState('exhale');
                setBreathText('Exhale...');
                await new Promise(r => setTimeout(r, 4000));
            };
            cycle();
            timer = setInterval(cycle, 10000);
        } else {
            setBreathState('idle');
            setBreathText('Ready?');
        }
        return () => clearInterval(timer);
    }, [isBreathing]);

    return (
        <div className="mental-health-container fade-in">
            <header className="zen-header">
                <motion.h1
                    initial={{ y: -20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.8 }}
                >
                    Mental Wellness Space
                </motion.h1>
                <p>Take a moment to breathe, reflect, and reset.</p>
            </header>

            {/* Mood Tracker */}
            <section className="mood-section">
                <h3>How are you feeling today?</h3>
                <div className="mood-grid">
                    {MOODS.map((mood) => (
                        <motion.button
                            key={mood.label}
                            className={`mood-btn ${selectedMood === mood.label ? 'active' : ''}`}
                            onClick={() => handleMoodSelect(mood.label)}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                        >
                            <span className="mood-emoji">{mood.emoji}</span>
                            <span className="mood-label">{mood.label}</span>
                        </motion.button>
                    ))}
                </div>
                {selectedMood && (
                    <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="mood-feedback"
                    >
                        Thanks for checking in. Tracking your mood helps explore patterns over time.
                    </motion.p>
                )}
            </section>

            {/* Anxiety Shield Section */}
            <section className="anxiety-shield">
                <div className="shield-header">
                    <h2>🛡️ Anxiety Shield</h2>
                    <p>Micro-tools to ground you in the present moment.</p>
                </div>
                <div className="shield-grid">
                    <GroundingWizard />
                    <BubblePopper />
                    <AffirmationCard />
                </div>
            </section>

            {/* More Mental Health Exercises */}
            <section className="anxiety-shield">
                <div className="shield-header">
                    <h2>🧘 More Mental Health Exercises</h2>
                    <p>Science-backed practices to build resilience and inner peace.</p>
                </div>
                <div className="shield-grid">
                    <JournalPrompt />
                    <GratitudeList />
                    <BodyScanRelaxation />
                </div>
            </section>

            {/* Mindful Games Section */}
            <section className="games-section">
                <div className="shield-header">
                    <h2><Gamepad2 className="inline-icon" /> Mindful Arcade</h2>
                    <p>Play to distract. Focus to calm.</p>
                </div>
                <div className="games-grid">
                    <CosmicFlow />
                    <SoundwaveSurfer />
                </div>
            </section>

            <div className="zen-card">
                <h3><Wind className="inline-icon" /> Box Breathing</h3>
                <p>Calm your nervous system with rhythmic breathing.</p>
                <div className="breathing-box">
                    <motion.div
                        className="circle-outer"
                        variants={circleVariants}
                        animate={breathState}
                    />
                    <div className="circle-inner">
                        {isBreathing ? (
                            <Pause size={32} style={{ cursor: 'pointer' }} onClick={() => setIsBreathing(false)} />
                        ) : (
                            <Play size={32} style={{ cursor: 'pointer' }} onClick={() => setIsBreathing(true)} />
                        )}
                    </div>
                </div>
                <div className="breath-instruction">{breathText}</div>
            </div>

            {/* AI Exercise Feedback */}
            <ExerciseFeedback selectedMood={selectedMood} />
        </div>
    );
};

/* ─── Journal Prompt ─── */
const JOURNAL_PROMPTS = [
    "What is one thing that made you smile today, no matter how small?",
    "Describe a moment this week when you felt at peace. What was happening around you?",
    "What emotion am I avoiding right now, and what would it feel like to sit with it?",
    "Write a letter of compassion to your past self from one year ago.",
    "What are three things I am proud of myself for — big or small?",
    "When did I last truly rest? What does rest mean to me?",
    "What would I do today if I wasn't afraid of failing?",
];

const JournalPrompt = () => {
    const [idx, setIdx] = useState(0);
    const [text, setText] = useState('');
    const [saved, setSaved] = useState(false);

    const nextPrompt = () => {
        setIdx(i => (i + 1) % JOURNAL_PROMPTS.length);
        setText('');
        setSaved(false);
    };

    const handleSave = () => {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
    };

    return (
        <div className="tool-card journal-card">
            <h3>📓 Journal Prompt</h3>
            <div className="journal-content">
                <AnimatePresence mode="wait">
                    <motion.p
                        key={idx}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="journal-question"
                    >
                        {JOURNAL_PROMPTS[idx]}
                    </motion.p>
                </AnimatePresence>
                <textarea
                    className="journal-textarea"
                    placeholder="Write freely here..."
                    value={text}
                    onChange={e => setText(e.target.value)}
                    rows={4}
                />
                <div className="journal-actions">
                    <button className="next-btn" onClick={nextPrompt}>New Prompt</button>
                    <button
                        className="new-quote-btn"
                        onClick={handleSave}
                        disabled={!text.trim()}
                        style={{ opacity: text.trim() ? 1 : 0.4 }}
                    >
                        {saved ? '✅ Saved!' : 'Save Entry'}
                    </button>
                </div>
            </div>
        </div>
    );
};

/* ─── Gratitude List ─── */
const GratitudeList = () => {
    const [items, setItems] = useState(['']);
    const [submitted, setSubmitted] = useState(false);

    const addItem = () => setItems(p => [...p, '']);
    const updateItem = (i, val) => setItems(p => p.map((x, j) => j === i ? val : x));
    const removeItem = (i) => setItems(p => p.filter((_, j) => j !== i));

    const handleSubmit = () => {
        const filled = items.filter(x => x.trim());
        if (filled.length === 0) return;
        setSubmitted(true);
        setTimeout(() => setSubmitted(false), 3000);
    };

    return (
        <div className="tool-card gratitude-card">
            <h3>🙏 Gratitude Practice</h3>
            <p style={{ fontSize: '0.85rem', opacity: 0.7, marginBottom: '1rem' }}>
                List things you're grateful for — big or tiny.
            </p>
            {!submitted ? (
                <div className="gratitude-content">
                    {items.map((item, i) => (
                        <div key={i} className="gratitude-row">
                            <span className="gratitude-num">{i + 1}.</span>
                            <input
                                className="gratitude-input"
                                placeholder={`e.g. "Morning coffee ☕"`}
                                value={item}
                                onChange={e => updateItem(i, e.target.value)}
                            />
                            {items.length > 1 && (
                                <button className="remove-btn" onClick={() => removeItem(i)}>×</button>
                            )}
                        </div>
                    ))}
                    {items.length < 5 && (
                        <button className="add-item-btn" onClick={addItem}>+ Add more</button>
                    )}
                    <button className="new-quote-btn" onClick={handleSubmit} style={{ marginTop: '1rem' }}>
                        ✨ Reflect
                    </button>
                </div>
            ) : (
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="gratitude-done"
                >
                    <div style={{ fontSize: '3rem' }}>💚</div>
                    <p>Beautiful! Gratitude rewires the brain for positivity.</p>
                </motion.div>
            )}
        </div>
    );
};

/* ─── Body Scan Relaxation ─── */
const BODY_SCAN_STEPS = [
    { area: "Feet & Toes", instruction: "Notice any tension in your feet. Gently wiggle your toes, then let them relax completely.", color: "#60a5fa" },
    { area: "Calves & Knees", instruction: "Feel the weight of your lower legs. Release any tightness in your calves and knees.", color: "#818cf8" },
    { area: "Thighs & Hips", instruction: "Let your thighs feel heavy and warm. Allow the hips to soften into the surface below.", color: "#a78bfa" },
    { area: "Belly & Back", instruction: "With each exhale, let your belly soften. Feel your lower back releasing tension.", color: "#c084fc" },
    { area: "Chest & Shoulders", instruction: "Drop your shoulders away from your ears. Let your chest open with each breath.", color: "#e879f9" },
    { area: "Neck & Jaw", instruction: "Unclench your jaw. Let your neck lengthen and relax. Release any tightness.", color: "#f0abfc" },
    { area: "Face & Mind", instruction: "Soften your forehead, your eyes, your temples. Let your mind drift and be still.", color: "#fbcfe8" },
];

const BodyScanRelaxation = () => {
    const [active, setActive] = useState(false);
    const [step, setStep] = useState(0);
    const [done, setDone] = useState(false);

    const next = () => {
        if (step < BODY_SCAN_STEPS.length - 1) setStep(s => s + 1);
        else setDone(true);
    };

    const reset = () => { setStep(0); setDone(false); setActive(false); };

    if (!active) return (
        <div className="tool-card bodyscan-card">
            <h3>🌊 Body Scan</h3>
            <p style={{ fontSize: '0.85rem', opacity: 0.7, marginBottom: '1.5rem' }}>
                A guided head-to-toe relaxation to release physical stress.
            </p>
            <button className="new-quote-btn" onClick={() => setActive(true)}>Begin Scan</button>
        </div>
    );

    if (done) return (
        <div className="tool-card bodyscan-card">
            <h3>🌊 Body Scan</h3>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="scan-done">
                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>✨</div>
                <p>Your body is fully relaxed. Take a moment to rest here.</p>
                <button className="next-btn" onClick={reset} style={{ marginTop: '1.5rem' }}>Start Over</button>
            </motion.div>
        </div>
    );

    const current = BODY_SCAN_STEPS[step];

    return (
        <div className="tool-card bodyscan-card">
            <h3 style={{ fontSize: '0.9rem', opacity: 0.6 }}>Body Scan · {step + 1}/{BODY_SCAN_STEPS.length}</h3>
            <AnimatePresence mode="wait">
                <motion.div
                    key={step}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    transition={{ duration: 0.4 }}
                    className="scan-step"
                >
                    <div className="scan-area" style={{ color: current.color }}>{current.area}</div>
                    <p className="scan-instruction">{current.instruction}</p>
                    <div className="scan-progress">
                        {BODY_SCAN_STEPS.map((_, i) => (
                            <div key={i} className={`scan-dot ${i <= step ? 'filled' : ''}`}
                                style={{ background: i <= step ? current.color : 'rgba(255,255,255,0.15)' }} />
                        ))}
                    </div>
                </motion.div>
            </AnimatePresence>
            <button className="next-btn" onClick={next} style={{ marginTop: '1rem' }}>
                {step === BODY_SCAN_STEPS.length - 1 ? 'Finish' : 'Next Area →'}
            </button>
        </div>
    );
};

/* ─── Micro-Components (original) ─── */
const GroundingWizard = () => {
    const [started, setStarted] = useState(false);
    const [step, setStep] = useState(0);
    const steps = [
        { count: 5, text: "Things you can SEE", color: "#fca5a5" },
        { count: 4, text: "Things you can TOUCH", color: "#fdba74" },
        { count: 3, text: "Things you can HEAR", color: "#fde047" },
        { count: 2, text: "Things you can SMELL", color: "#86efac" },
        { count: 1, text: "Thing you can TASTE", color: "#93c5fd" },
    ];

    const handleNext = () => {
        if (step < steps.length - 1) setStep(step + 1);
        else { setStarted(false); setStep(0); }
    };

    if (!started) return (
        <div className="tool-card grounding-card">
            <h3>5-4-3-2-1 Grounding</h3>
            <div className="wizard-content">
                <p style={{ marginBottom: '1.5rem', opacity: 0.8 }}>Use your senses to anchor yourself in the present.</p>
                <button className="new-quote-btn" onClick={() => setStarted(true)}>Start Exercise</button>
            </div>
        </div>
    );

    return (
        <div className="tool-card grounding-card">
            <h3 style={{ fontSize: '1rem', opacity: 0.7 }}>Grounding...</h3>
            <div className="wizard-content">
                <AnimatePresence mode="wait">
                    <motion.div key={step} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.1 }} transition={{ duration: 0.3 }} className="wizard-step">
                        <div className="step-number" style={{ color: steps[step].color }}>{steps[step].count}</div>
                        <p>{steps[step].text}</p>
                    </motion.div>
                </AnimatePresence>
                <button className="next-btn" onClick={handleNext}>{step === steps.length - 1 ? 'Finish' : 'Next'}</button>
            </div>
        </div>
    );
};

/* Sound Engine */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

const playPopSound = () => {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
};

const playFairySound = () => {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const playNote = (freq, delay) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, audioCtx.currentTime + delay);
        gain.gain.linearRampToValueAtTime(0.2, audioCtx.currentTime + delay + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + 0.8);
        osc.start(audioCtx.currentTime + delay);
        osc.stop(audioCtx.currentTime + delay + 0.8);
    };
    playNote(554.37, 0);
    playNote(698.46, 0.1);
    playNote(830.61, 0.2);
    playNote(1108.73, 0.3);
    playNote(1396.91, 0.4);
};

const BubblePopper = () => {
    const [bubbles, setBubbles] = useState(Array(16).fill(false));
    const popBubble = (idx) => {
        if (bubbles[idx]) return;
        playPopSound();
        const newBubbles = [...bubbles];
        newBubbles[idx] = true;
        setBubbles(newBubbles);
        if (navigator.vibrate) navigator.vibrate(20);
        if (newBubbles.every(b => b)) {
            setTimeout(() => { setBubbles(Array(16).fill(false)); playFairySound(); }, 800);
        }
    };
    return (
        <div className="tool-card popper-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ margin: 0 }}>Pop It!</h3>
                <button onClick={() => setBubbles(Array(16).fill(false))} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem', cursor: 'pointer' }}>Reset</button>
            </div>
            <div className="bubble-grid">
                {bubbles.map((isPopped, idx) => (
                    <motion.div key={idx} className={`bubble ${isPopped ? 'popped' : ''}`} onClick={() => popBubble(idx)} whileTap={{ scale: 0.7 }} animate={isPopped ? { scale: 0.9 } : { scale: 1 }} />
                ))}
            </div>
        </div>
    );
};

const AffirmationCard = () => {
    const affirmations = [
        "I am safe right now.",
        "This feeling will pass.",
        "I am stronger than my anxiety.",
        "I trust myself.",
        "I breathe in calm, I breathe out stress.",
        "I am enough.",
        "One step at a time.",
    ];
    const [index, setIndex] = useState(0);
    const nextAffirmation = () => { playFairySound(); setIndex((prev) => (prev + 1) % affirmations.length); };
    return (
        <div className="tool-card affirmation-card">
            <h3>Instant Calm</h3>
            <div className="affirmation-text">
                <AnimatePresence mode="wait">
                    <motion.p key={index} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.4 }} className="quote">
                        "{affirmations[index]}"
                    </motion.p>
                </AnimatePresence>
            </div>
            <button className="new-quote-btn" onClick={nextAffirmation}>Need Strength ✨</button>
        </div>
    );
};

const playTwinkleSound = () => {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const freqs = [1046.50, 1174.66, 1318.51, 1567.98, 1760.00];
    const freq = freqs[Math.floor(Math.random() * freqs.length)];
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.02, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
};

const CosmicFlow = () => {
    const canvasRef = useRef(null);
    const [isActive, setIsActive] = useState(false);

    useEffect(() => {
        if (!isActive) return;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        let animationFrameId;
        const resize = () => {
            if (canvas) {
                const parent = canvas.parentElement;
                canvas.width = parent.offsetWidth;
                canvas.height = parent.offsetHeight;
            }
        };
        resize();
        window.addEventListener('resize', resize);
        let particles = [];
        let hue = 0;
        const handleMove = (x, y) => {
            for (let i = 0; i < 2; i++) particles.push(new Particle(x, y));
            if (Math.random() < 0.3) playTwinkleSound();
        };
        canvas.addEventListener('mousemove', (e) => {
            const rect = canvas.getBoundingClientRect();
            handleMove(e.clientX - rect.left, e.clientY - rect.top);
        });
        canvas.addEventListener('touchmove', (e) => {
            const rect = canvas.getBoundingClientRect();
            handleMove(e.touches[0].clientX - rect.left, e.touches[0].clientY - rect.top);
        });
        class Particle {
            constructor(x, y) {
                this.x = x; this.y = y;
                this.size = Math.random() * 3 + 1;
                this.speedX = Math.random() * 2 - 1;
                this.speedY = Math.random() * 2 - 1;
                this.color = `hsl(${hue}, 100%, 70%)`;
            }
            update() { this.x += this.speedX; this.y += this.speedY; if (this.size > 0.1) this.size -= 0.05; }
            draw() { ctx.fillStyle = this.color; ctx.beginPath(); ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2); ctx.fill(); }
        }
        const animate = () => {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            for (let i = 0; i < particles.length; i++) {
                particles[i].update(); particles[i].draw();
                if (particles[i].size <= 0.1) { particles.splice(i, 1); i--; }
            }
            hue += 5;
            animationFrameId = requestAnimationFrame(animate);
        };
        animate();
        return () => { window.removeEventListener('resize', resize); cancelAnimationFrame(animationFrameId); };
    }, [isActive]);

    return (
        <div className="tool-card game-card" style={{ padding: 0, overflow: 'hidden', background: '#0f172a', position: 'relative', minHeight: '350px' }}>
            {!isActive && (
                <div className="game-overlay">
                    <h3 style={{ color: 'white', marginBottom: '0.5rem' }}>Cosmic Flow</h3>
                    <p style={{ marginBottom: '1rem', color: '#cbd5e1' }}>Touch the void to create stardust.</p>
                    <button className="new-quote-btn" onClick={() => { setIsActive(true); playFairySound(); }}>Enter Void ✨</button>
                </div>
            )}
            <canvas ref={canvasRef} style={{ width: '100%', height: '100%', cursor: 'crosshair', display: 'block' }} />
        </div>
    );
};

let oceanNode = null;
let oceanGain = null;

const toggleOceanSound = (play) => {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    if (play) {
        if (oceanNode) return;
        const bufferSize = audioCtx.sampleRate * 2;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) { const white = Math.random() * 2 - 1; data[i] = (0 + (0.1 * white)) / 1.1; data[i] *= 3.5; }
        oceanNode = audioCtx.createBufferSource();
        oceanNode.buffer = buffer;
        oceanNode.loop = true;
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 400;
        oceanGain = audioCtx.createGain();
        oceanGain.gain.setValueAtTime(0, audioCtx.currentTime);
        oceanNode.connect(filter);
        filter.connect(oceanGain);
        oceanGain.connect(audioCtx.destination);
        oceanNode.start();
    } else {
        if (oceanNode) {
            oceanGain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 1);
            setTimeout(() => { if (oceanNode) { oceanNode.stop(); oceanNode.disconnect(); oceanNode = null; } }, 1000);
        }
    }
};

const SoundwaveSurfer = () => {
    const [isPlaying, setIsPlaying] = useState(false);
    const [score, setScore] = useState(0);
    const [feedback, setFeedback] = useState("");
    const [phase, setPhase] = useState("Exhale");

    useEffect(() => {
        let interval;
        if (isPlaying) {
            toggleOceanSound(true);
            const CYCLE = 6000;
            const waveLoop = () => {
                if (!oceanGain) return;
                const now = audioCtx.currentTime;
                oceanGain.gain.linearRampToValueAtTime(0.8, now + 3);
                oceanGain.gain.linearRampToValueAtTime(0.1, now + 6);
            };
            waveLoop();
            setPhase("Inhale");
            interval = setInterval(() => { waveLoop(); setPhase("Inhale"); setTimeout(() => setPhase("Exhale"), 3000); }, CYCLE);
        } else { toggleOceanSound(false); setPhase("Exhale"); }
        return () => { clearInterval(interval); toggleOceanSound(false); };
    }, [isPlaying]);

    const handleTap = () => {
        if (!isPlaying) return;
        playFairySound();
        setScore(prev => prev + 1);
        setFeedback("🌊 Flow");
        setTimeout(() => setFeedback(""), 1000);
    };

    return (
        <div className="tool-card game-card surfer-card" style={{ background: 'linear-gradient(180deg, #0f172a 0%, #1e293b 100%)', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            {!isPlaying ? (
                <div className="game-overlay">
                    <h3 style={{ color: 'white', marginBottom: '0.5rem' }}>Soundwave Surfer</h3>
                    <p style={{ marginBottom: '1rem', color: '#cbd5e1' }}>Sync your breath. Tap with the tide.</p>
                    <button className="new-quote-btn" onClick={() => setIsPlaying(true)}>Start Waves 🌊</button>
                </div>
            ) : (
                <>
                    <div style={{ position: 'absolute', top: 20, left: 20, color: '#94a3b8', zIndex: 10 }}>Sync: {score}</div>
                    <div style={{ position: 'absolute', top: '20%', fontSize: '1.5rem', color: 'rgba(255,255,255,0.8)', fontWeight: 300 }}>{phase}</div>
                    <AnimatePresence>
                        {feedback && (
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ position: 'absolute', top: '35%', color: '#60a5fa', fontWeight: 'bold' }}>
                                {feedback}
                            </motion.div>
                        )}
                    </AnimatePresence>
                    <motion.div className="ocean-wave" animate={{ y: phase === "Inhale" ? [100, -50] : [-50, 100], backgroundColor: phase === "Inhale" ? "#3b82f6" : "#1e40af" }} transition={{ duration: 3, ease: "easeInOut" }} style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', height: '60%', opacity: 0.4, borderRadius: '50% 50% 0 0', scale: 1.5 }} />
                    <button onClick={handleTap} className="surfer-btn" style={{ zIndex: 20, marginTop: 'auto', marginBottom: '2rem', padding: '1rem 3rem', borderRadius: '50px', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.3)', color: 'white', cursor: 'pointer', backdropFilter: 'blur(5px)', transition: 'all 0.2s' }}>
                        Tap with Wave
                    </button>
                </>
            )}
        </div>
    );
};

/* ─── AI Exercise Feedback Component ─── */
const QUESTIONS = [
    {
        id: 'rating',
        type: 'stars',
        question: 'How much have the mental health exercises helped you overall?',
    },
    {
        id: 'favorite',
        type: 'text',
        question: 'Which exercise do you find most effective and why?',
        placeholder: 'e.g. "Box breathing helps me calm down instantly during panic..."',
    },
    {
        id: 'shift',
        type: 'text',
        question: 'What mental or emotional shift have you noticed since practicing these exercises?',
        placeholder: 'e.g. "I feel more present and less reactive to stress..."',
    },
];

const StarRating = ({ value, onChange }) => (
    <div className="star-row">
        {[1, 2, 3, 4, 5].map(n => (
            <button key={n} className={`star-btn ${n <= value ? 'active' : ''}`} onClick={() => onChange(n)}>
                <Star size={28} fill={n <= value ? '#f59e0b' : 'none'} color={n <= value ? '#f59e0b' : 'rgba(255,255,255,0.3)'} />
            </button>
        ))}
        <span className="star-label">
            {value === 0 ? 'Tap to rate' : ['', 'Not really', 'A little', 'Somewhat', 'Quite a bit', 'Tremendously!'][value]}
        </span>
    </div>
);

const ExerciseFeedback = ({ selectedMood }) => {
    const [answers, setAnswers] = useState({ rating: 0, favorite: '', shift: '' });
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState('');
    const [error, setError] = useState('');

    const isValid = answers.rating > 0 && answers.favorite.trim() && answers.shift.trim();

    const handleSubmit = async () => {
        if (!isValid) return;
        setLoading(true);
        setFeedback('');
        setError('');

        const qaPayload = [
            { question: QUESTIONS[0].question, answer: `${answers.rating} out of 5 stars` },
            { question: QUESTIONS[1].question, answer: answers.favorite },
            { question: QUESTIONS[2].question, answer: answers.shift },
        ];

        try {
            const res = await fetch(`${API_BASE}/api/mental-health/feedback`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mood: selectedMood || null, answers: qaPayload }),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.detail || `Server error ${res.status}`);
            }
            const data = await res.json();
            setFeedback(data.feedback || '');
        } catch (e) {
            setError(e.message || 'Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="feedback-section">
            <div className="feedback-header">
                <Brain size={28} className="feedback-icon" />
                <div>
                    <h2 className="feedback-title">How Are Your Exercises Helping You?</h2>
                    <p className="feedback-sub">Share your experience and get personalized AI insights from your wellness coach.</p>
                </div>
            </div>

            <div className="feedback-questions">
                {/* Star Rating */}
                <div className="feedback-q">
                    <label className="feedback-q-label">
                        <span className="q-num">01</span>
                        {QUESTIONS[0].question}
                    </label>
                    <StarRating value={answers.rating} onChange={v => setAnswers(a => ({ ...a, rating: v }))} />
                </div>

                {/* Text Questions */}
                {QUESTIONS.slice(1).map((q, i) => (
                    <div key={q.id} className="feedback-q">
                        <label className="feedback-q-label">
                            <span className="q-num">0{i + 2}</span>
                            {q.question}
                        </label>
                        <textarea
                            className="feedback-textarea"
                            placeholder={q.placeholder}
                            value={answers[q.id]}
                            onChange={e => setAnswers(a => ({ ...a, [q.id]: e.target.value }))}
                            rows={3}
                        />
                    </div>
                ))}
            </div>

            {error && <div className="feedback-error">⚠️ {error}</div>}

            <button
                className={`feedback-submit-btn ${loading ? 'loading' : ''}`}
                onClick={handleSubmit}
                disabled={loading || !isValid}
            >
                {loading
                    ? <><span className="fb-spinner" /> Generating your insight...</>
                    : <><Sparkles size={18} /> Get My AI Wellness Insight</>
                }
            </button>

            <AnimatePresence>
                {feedback && (
                    <motion.div
                        className="ai-response-card"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.5 }}
                    >
                        <div className="ai-response-header">
                            <Sparkles size={20} className="ai-sparkle" />
                            <span>Your Personalized Wellness Insight</span>
                        </div>
                        <div className="ai-response-body">
                            {feedback.split('\n').filter(p => p.trim()).map((para, i) => (
                                <p key={i}>{para}</p>
                            ))}
                        </div>
                        <div className="ai-disclaimer">✨ Generated by NVIDIA AI · Always complement with professional support if needed.</div>
                    </motion.div>
                )}
            </AnimatePresence>
        </section>
    );
};

export default MentalHealth;
