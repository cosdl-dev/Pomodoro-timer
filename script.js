const timerDisplay = {
    minutes: document.getElementById('minutes'),
    seconds: document.getElementById('seconds')
};
const startBtn = document.getElementById('start-btn');
const resetBtn = document.getElementById('reset-btn');
const tabs = document.querySelectorAll('.tab');
const focusTimeDisplay = document.getElementById('focus-time');
const timerCircle = document.querySelector('.timer-circle');

// Progress Ring Elements
const circle = document.querySelector('.progress-ring__circle');
const radius = circle.r.baseVal.value;
const circumference = radius * 2 * Math.PI;

circle.style.strokeDasharray = `${circumference} ${circumference}`;
circle.style.strokeDashoffset = circumference;

function setProgress(percent) {
    const offset = circumference - (percent / 100) * circumference;
    circle.style.strokeDashoffset = offset;
}

let interval;
let timeLeft = 25 * 60;
let isRunning = false;
let currentMode = 'pomodoro';
let totalFocusMinutes = parseInt(localStorage.getItem('notionPomodoroFocusTime') || '0');

const MODES = {
    pomodoro: 25 * 60,
    shortBreak: 5 * 60,
    longBreak: 15 * 60
};

// Initialize Focus Time
focusTimeDisplay.textContent = totalFocusMinutes;

// --- Sound Effect ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playNotificationSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
    oscillator.frequency.exponentialRampToValueAtTime(1046.5, audioCtx.currentTime + 0.1); // C6

    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.5);
}

// --- Confetti Effect ---
const canvas = document.getElementById('confetti-canvas');
const ctx = canvas.getContext('2d');
let confetti = [];

function resizeCanvas() {
    canvas.width = canvas.parentElement.offsetWidth;
    canvas.height = canvas.parentElement.offsetHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

class Particle {
    constructor() {
        this.x = canvas.width / 2;
        this.y = canvas.height / 2;
        this.vx = (Math.random() - 0.5) * 10;
        this.vy = (Math.random() - 0.5) * 10;
        this.size = Math.random() * 6 + 2;
        this.color = `hsl(${Math.random() * 360}, 70%, 50%)`;
        this.life = 100;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
    }
    draw() {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

function startConfetti() {
    confetti = [];
    for (let i = 0; i < 100; i++) {
        confetti.push(new Particle());
    }
    animateConfetti();
}

function animateConfetti() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    confetti.forEach((p, index) => {
        p.update();
        p.draw();
        if (p.life <= 0) confetti.splice(index, 1);
    });
    if (confetti.length > 0) requestAnimationFrame(animateConfetti);
}

// --- Timer Logic ---

function updateDisplay() {
    const m = Math.floor(timeLeft / 60);
    const s = timeLeft % 60;

    if (document.activeElement !== timerDisplay.minutes) {
        timerDisplay.minutes.textContent = m.toString().padStart(2, '0');
    }
    if (document.activeElement !== timerDisplay.seconds) {
        timerDisplay.seconds.textContent = s.toString().padStart(2, '0');
    }

    document.title = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')} - Notion Pomodoro`;

    const totalTime = MODES[currentMode];
    const percent = (timeLeft / totalTime) * 100;
    setProgress(percent);
}

function startTimer() {
    if (isRunning) {
        clearInterval(interval);
        isRunning = false;
        startBtn.textContent = 'Start';
        timerCircle.classList.remove('running');
        return;
    }

    isRunning = true;
    startBtn.textContent = 'Pause';
    timerCircle.classList.add('running');

    interval = setInterval(() => {
        if (timeLeft > 0) {
            timeLeft--;
            updateDisplay();

            if (currentMode === 'pomodoro' && timeLeft % 60 === 0) {
                totalFocusMinutes++;
                localStorage.setItem('notionPomodoroFocusTime', totalFocusMinutes);
                focusTimeDisplay.textContent = totalFocusMinutes;
            }
        } else {
            clearInterval(interval);
            isRunning = false;
            startBtn.textContent = 'Start';
            timerCircle.classList.remove('running');
            playNotificationSound();
            startConfetti();
        }
    }, 1000);
}

function resetTimer() {
    clearInterval(interval);
    isRunning = false;
    startBtn.textContent = 'Start';
    timerCircle.classList.remove('running');
    timeLeft = MODES[currentMode];
    updateDisplay();
}

function switchMode(mode) {
    timerCircle.style.opacity = '0';

    setTimeout(() => {
        currentMode = mode;
        timeLeft = MODES[mode];

        tabs.forEach(tab => {
            if (tab.dataset.mode === mode) {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });

        resetTimer();
        timerCircle.style.opacity = '1';
    }, 200);
}

function handleManualInput(e) {
    if (e.type === 'keydown' && e.key !== 'Enter') return;
    if (e.key === 'Enter') {
        e.preventDefault();
        e.target.blur();
    }

    if (isRunning) startTimer();

    let val = parseInt(e.target.textContent);
    if (isNaN(val) || val < 0) val = 0;

    if (e.target.id === 'minutes') {
        if (val > 99) val = 99;
        const currentSeconds = timeLeft % 60;
        timeLeft = (val * 60) + currentSeconds;
    } else {
        if (val > 59) val = 59;
        const currentMinutes = Math.floor(timeLeft / 60);
        timeLeft = (currentMinutes * 60) + val;
    }

    updateDisplay();
}

// Event Listeners
startBtn.addEventListener('click', startTimer);
resetBtn.addEventListener('click', resetTimer);

tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        switchMode(tab.dataset.mode);
    });
});

[timerDisplay.minutes, timerDisplay.seconds].forEach(el => {
    el.addEventListener('blur', handleManualInput);
    el.addEventListener('keydown', handleManualInput);
    el.addEventListener('focus', () => {
        if (isRunning) startTimer();
    });
});

// Initialize
circle.style.strokeDashoffset = 0;
updateDisplay();
