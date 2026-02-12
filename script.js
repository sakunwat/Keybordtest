// ป้องกัน shortcut รบกวนการทดสอบ (Ctrl+R, F5, Ctrl+T, DevTools ฯลฯ)
document.addEventListener('keydown', e => {
    if (
        e.key === 'F5' ||
        (e.ctrlKey && ['r','R','t','T','w','W','n','N'].includes(e.key)) ||
        (e.ctrlKey && e.shiftKey && ['i','I','j','J'].includes(e.key)) ||
        (e.altKey && e.key === 'F4') ||
        e.key === 'F11' ||
        (e.ctrlKey && e.key === 'Tab') ||
        e.metaKey  // ห้าม Command + ... บน Mac ด้วย
    ) {
        e.preventDefault();
        e.stopPropagation();
        return false;
    }
}, { capture: true });

// Keyboard Layout Data (เพิ่มลูกศร + ปุ่มพิเศษให้ครบขึ้น)
const keyboardLayout = [
    ['Escape', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'PrintScreen', 'ScrollLock', 'Pause'],
    ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Backspace'],
    ['Tab', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', '\\'],
    ['CapsLock', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'", 'Enter'],
    ['ShiftLeft', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/', 'ShiftRight'],
    ['ControlLeft', 'MetaLeft', 'AltLeft', 'Space', 'AltRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'],
    ['Insert', 'Home', 'PageUp', 'Delete', 'End', 'PageDown', 'ContextMenu']
];

const keyDisplayNames = {
    'Escape': 'Esc', 'Backspace': '←', 'Tab': 'Tab ↹', 'CapsLock': 'Caps',
    'ShiftLeft': 'Shift', 'ShiftRight': 'Shift', 'ControlLeft': 'Ctrl', 'ControlRight': 'Ctrl',
    'MetaLeft': 'Win ⌘', 'MetaRight': 'Win ⌘', 'AltLeft': 'Alt', 'AltRight': 'Alt',
    'Enter': 'Enter ↵', 'Space': ' ', 'ContextMenu': '≣',
    'ArrowUp': '↑', 'ArrowDown': '↓', 'ArrowLeft': '←', 'ArrowRight': '→',
    'PrintScreen': 'PrtSc', 'ScrollLock': 'ScrLk', 'Pause': 'Pause'
};

// State Variables
let testedKeys = new Set();
let totalPresses = 0;
let chatterRecords = new Map(); // key → {lastTime, count, timer}
const CHATTER_WINDOW = 180;       // ms
const CHATTER_MIN_BOUNCES = 3;    // ต้องเด้งอย่างน้อยกี่ครั้งในช่วงเวลาข้างบน

// DOM Elements
const keyboardContainer = document.getElementById('keyboard');
const logContainer = document.getElementById('errorLog');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initKeyboard();
    initMouse();
    updateSensitivity();
});

function initKeyboard() {
    keyboardContainer.innerHTML = '';
    keyboardLayout.forEach(row => {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'row';
        row.forEach(key => {
            const keyEl = document.createElement('div');
            keyEl.className = 'key';
            keyEl.dataset.code = key;
            if (key === 'Space') keyEl.classList.add('key-space');
            if (key.includes('Shift')) keyEl.classList.add('key-shift');
            if (key === 'Enter') keyEl.classList.add('key-enter');
            if (key === 'Tab') keyEl.classList.add('key-tab');
            if (key === 'CapsLock') keyEl.classList.add('key-caps');
            keyEl.textContent = keyDisplayNames[key] || key.toUpperCase();
            rowDiv.appendChild(keyEl);
        });
        keyboardContainer.appendChild(rowDiv);
    });
}

function updateSensitivity() {
    // ฟังก์ชันนี้ยังใช้ได้ตามเดิม (แต่ตอนนี้เราไม่ได้ใช้ chatterThreshold แล้ว)
    // เก็บไว้เผื่ออยากปรับ sensitivity ในอนาคต
}

document.addEventListener('keydown', e => {
    if (e.repeat) return; // ข้ามการกดค้างซ้ำ

    let code = e.code;
    if (code.startsWith('Key')) code = code.slice(3).toLowerCase();
    if (code.startsWith('Digit')) code = code.slice(5);
    if (code.startsWith('Numpad')) code = 'Numpad' + code.slice(6);

    const keyEl = document.querySelector(`.key[data-code="${code}"]`);
    if (!keyEl) return;

    const now = Date.now();

    // Chatter detection (เสถียรขึ้น)
    let record = chatterRecords.get(code) || { lastTime: 0, count: 0, timer: null };
    if (now - record.lastTime < CHATTER_WINDOW) {
        record.count++;
    } else {
        record.count = 1;
    }
    record.lastTime = now;

    if (record.timer) clearTimeout(record.timer);
    record.timer = setTimeout(() => chatterRecords.delete(code), CHATTER_WINDOW + 100);

    chatterRecords.set(code, record);

    if (record.count >= CHATTER_MIN_BOUNCES) {
        handleChatter(code, record.count);
        keyEl.classList.add('error');
    }

    // แสดงสถานะ active และนับสถิติ
    keyEl.classList.add('active');
    testedKeys.add(code);
    totalPresses++;
    updateStats();
});

document.addEventListener('keyup', e => {
    let code = e.code;
    if (code.startsWith('Key')) code = code.slice(3).toLowerCase();
    if (code.startsWith('Digit')) code = code.slice(5);

    const keyEl = document.querySelector(`.key[data-code="${code}"]`);
    if (keyEl) {
        keyEl.classList.remove('active');
    }
});

function handleChatter(key, count) {
    const msg = `⚠️ ปุ่ม <b>${key.toUpperCase()}</b> เบิ้ล/เด้ง ${count} ครั้ง`;
    const logItem = document.createElement('div');
    logItem.className = 'log-item';
    logItem.innerHTML = `
        <span>${key.toUpperCase()} (Chatter)</span>
        <span class="log-time">${count} bounces</span>
    `;
    const empty = logContainer.querySelector('.empty-state');
    if (empty) empty.remove();
    logContainer.prepend(logItem);

    showToast(msg);
}

function showToast(html) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = html;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 400);
    }, 2200);
}

function updateStats() {
    document.getElementById('totalPressed').textContent = totalPresses;
    document.getElementById('totalTested').textContent = testedKeys.size;
    const total = document.querySelectorAll('.key').length;
    const percent = total > 0 ? Math.round((testedKeys.size / total) * 100) : 0;
    document.getElementById('percentage').textContent = percent + '%';
}

function resetTest() {
    testedKeys.clear();
    totalPresses = 0;
    chatterRecords.clear();
    document.querySelectorAll('.key').forEach(k => {
        k.classList.remove('active', 'tested', 'error');
    });
    logContainer.innerHTML = '<div class="empty-state">ยังไม่พบปุ่มเบิ้ลหรือกดเอง</div>';
    updateStats();
}

function clearAll() {
    resetTest();
    ['leftClicks','rightClicks','scrollDelta'].forEach(id => {
        document.getElementById(id).textContent = '0';
    });
}

// Mouse Logic (เหมือนเดิม)
function initMouse() {
    let l = 0, r = 0, s = 0;
    const ml = document.getElementById('mouseLeftBtn');
    const mr = document.getElementById('mouseRightBtn');
    const wheel = document.getElementById('scrollWheel');

    document.addEventListener('mousedown', e => {
        if (e.button === 0) { l++; ml.classList.add('active'); document.getElementById('leftClicks').textContent = l; }
        if (e.button === 2) { r++; mr.classList.add('active'); document.getElementById('rightClicks').textContent = r; }
    });

    document.addEventListener('mouseup', () => {
        ml.classList.remove('active');
        mr.classList.remove('active');
    });

    document.addEventListener('contextmenu', e => e.preventDefault());

    document.addEventListener('wheel', e => {
        e.preventDefault();
        s += Math.abs(Math.round(e.deltaY));
        document.getElementById('scrollDelta').textContent = s;
        const deg = e.deltaY > 0 ? 360 : -360;
        wheel.style.transform = `rotateX(${deg}deg)`;
        setTimeout(() => wheel.style.transform = '', 180);
    }, { passive: false });
}