(function () {
    if (!window.matchMedia('(pointer: coarse)').matches && !('ontouchstart' in window)) return;

    const style = document.createElement('style');
    style.textContent = `
        #mobileControls{position:fixed;inset:0;z-index:99999;display:none;pointer-events:none;font:700 11px Arial,sans-serif;color:#fff;user-select:none;-webkit-user-select:none}
        #mobileLook{position:absolute;left:42%;right:0;top:9%;bottom:8%;pointer-events:auto;touch-action:none}
        #mobileJoy{position:absolute;left:14px;bottom:14px;width:156px;height:156px;border:2px solid #ffffff88;border-radius:50%;background:#10131aaa;pointer-events:auto;touch-action:none}
        #mobileKnob{position:absolute;left:43px;top:43px;width:66px;height:66px;border-radius:50%;background:#ed2939dd;border:2px solid #fff;box-shadow:0 3px 12px #0009}
        #mobileActions{position:absolute;right:10px;bottom:10px;display:grid;grid-template-columns:repeat(3,68px);gap:8px;pointer-events:auto}
        .mobileButton{height:58px;min-width:68px;border:1px solid #ffffff88;border-radius:12px;background:#151820dd;color:#fff;font:800 10px Arial,sans-serif;touch-action:none}
        .mobileButton:active{background:#ed2939}
        .mobileButton.fire{height:66px;background:#ed2939ee}
        #mobilePause{position:absolute;right:12px;top:12px;width:82px;height:48px;pointer-events:auto}
    `;
    document.head.appendChild(style);

    const controls = document.createElement('div');
    controls.id = 'mobileControls';
    controls.innerHTML = `
        <div id="mobileLook"></div>
        <div id="mobileJoy"><div id="mobileKnob"></div></div>
        <div id="mobileActions">
            <button class="mobileButton fire" data-mouse="0">ATEŞ</button>
            <button class="mobileButton" data-key="Space">ZIPLA</button>
            <button class="mobileButton" data-key="ShiftLeft">KOŞ</button>
            <button class="mobileButton" data-mouse="2">NİŞAN</button>
            <button class="mobileButton" data-key="KeyE">KULLAN</button>
            <button class="mobileButton" data-key="KeyR">DOLDUR</button>
            <button class="mobileButton" data-key="KeyB">MARKET</button>
            <button class="mobileButton" data-key="KeyI">ÇANTA</button>
            <button class="mobileButton" data-key="KeyZ">HARİTA</button>
        </div>
        <button id="mobilePause" class="mobileButton">DURAKLAT</button>`;
    document.body.appendChild(controls);

    const look = document.getElementById('mobileLook');
    const joy = document.getElementById('mobileJoy');
    const knob = document.getElementById('mobileKnob');
    const pause = document.getElementById('mobilePause');
    const pressedKeys = new Set();
    let virtualLock = false;
    let lookPointer = null;
    let previousLook = null;
    let joyPointer = null;
    const joyKeys = new Set();

    function sync() {
        controls.style.display = locked && !dead ? 'block' : 'none';
    }

    function keyDown(code) {
        if (pressedKeys.has(code)) return;
        pressedKeys.add(code);
        window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true }));
    }

    function keyUp(code) {
        if (!pressedKeys.has(code)) return;
        pressedKeys.delete(code);
        window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true }));
    }

    const pressedMouse = new Set();
    function mouseMask() {
        let mask = 0;
        pressedMouse.forEach(button => { mask |= button === 2 ? 2 : 1; });
        return mask;
    }
    function mouseDown(button) {
        pressedMouse.add(button);
        document.dispatchEvent(new MouseEvent('mousedown', { button, buttons: mouseMask(), bubbles: true, cancelable: true, view: window }));
    }
    function mouseUp(button) {
        pressedMouse.delete(button);
        document.dispatchEvent(new MouseEvent('mouseup', { button, buttons: mouseMask(), bubbles: true, cancelable: true, view: window }));
    }

    const originalExit = document.exitPointerLock
        ? document.exitPointerLock.bind(document)
        : function () {};
    ren.domElement.requestPointerLock = function () {
        virtualLock = true;
        locked = true;
        const pausePanel = document.getElementById('pause');
        if (pausePanel) pausePanel.style.display = 'none';
        sync();
        return Promise.resolve();
    };
    document.exitPointerLock = function () {
        if (virtualLock) {
            virtualLock = false;
            locked = false;
            clearJoy();
            sync();
            return Promise.resolve();
        }
        return originalExit();
    };

    function pauseGame() {
        if (!locked) return;
        document.exitPointerLock();
        const pausePanel = document.getElementById('pause');
        if (pausePanel) pausePanel.style.display = 'flex';
        sync();
    }
    pause.addEventListener('pointerdown', function (event) {
        event.preventDefault();
        event.stopPropagation();
        pauseGame();
    });

    let looking = false;
    look.addEventListener('pointerdown', function (event) {
        if (!locked || event.target.closest('.mobileButton')) return;
        event.preventDefault();
        lookPointer = event.pointerId;
        previousLook = { x: event.clientX, y: event.clientY };
        look.setPointerCapture(event.pointerId);
        looking = true;
    });
    look.addEventListener('pointermove', function (event) {
        if (!looking || event.pointerId !== lookPointer || !previousLook) return;
        event.preventDefault();
        const dx = event.clientX - previousLook.x;
        const dy = event.clientY - previousLook.y;
        previousLook = { x: event.clientX, y: event.clientY };
        const speed = 0.004 * sens / (1 + aim * 2);
        P.yaw -= dx * speed;
        P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch - dy * speed));
    });
    function endLook(event) {
        if (event.pointerId !== lookPointer) return;
        looking = false;
        lookPointer = null;
        previousLook = null;
    }
    look.addEventListener('pointerup', endLook);
    look.addEventListener('pointercancel', endLook);

    function clearJoy() {
        joyKeys.forEach(keyUp);
        joyKeys.clear();
        knob.style.transform = '';
    }
    function updateJoy(event) {
        const rect = joy.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = event.clientX - cx;
        let dy = event.clientY - cy;
        const max = rect.width * 0.34;
        const distance = Math.hypot(dx, dy);
        if (distance > max) {
            dx = dx / distance * max;
            dy = dy / distance * max;
        }
        knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        const next = new Set();
        if (dy < -max * 0.14) next.add('KeyW');
        if (dy > max * 0.14) next.add('KeyS');
        if (dx < -max * 0.14) next.add('KeyA');
        if (dx > max * 0.14) next.add('KeyD');
        joyKeys.forEach(key => { if (!next.has(key)) keyUp(key); });
        next.forEach(key => { if (!joyKeys.has(key)) keyDown(key); });
        joyKeys.clear();
        next.forEach(key => joyKeys.add(key));
    }
    joy.addEventListener('pointerdown', function (event) {
        if (!locked) return;
        event.preventDefault();
        joyPointer = event.pointerId;
        joy.setPointerCapture(event.pointerId);
        updateJoy(event);
    });
    joy.addEventListener('pointermove', function (event) {
        if (event.pointerId === joyPointer) {
            event.preventDefault();
            updateJoy(event);
        }
    });
    function endJoy(event) {
        if (event.pointerId !== joyPointer) return;
        joyPointer = null;
        clearJoy();
    }
    joy.addEventListener('pointerup', endJoy);
    joy.addEventListener('pointercancel', endJoy);

    controls.querySelectorAll('[data-key],[data-mouse]').forEach(function (button) {
        let active = false;
        const start = function (event) {
            event.preventDefault();
            event.stopPropagation();
            if (active) return;
            active = true;
            if (event.pointerId !== undefined) button.setPointerCapture(event.pointerId);
            if (button.hasAttribute('data-key')) keyDown(button.dataset.key);
            else mouseDown(Number(button.dataset.mouse));
        };
        const end = function (event) {
            event.preventDefault();
            if (!active) return;
            active = false;
            if (button.hasAttribute('data-key')) keyUp(button.dataset.key);
            else mouseUp(Number(button.dataset.mouse));
        };
        button.addEventListener('pointerdown', start);
        button.addEventListener('pointerup', end);
        button.addEventListener('pointercancel', end);
        button.addEventListener('lostpointercapture', end);
    });

    window.addEventListener('blur', function () {
        pressedKeys.forEach(keyUp);
        Array.from(pressedMouse).forEach(mouseUp);
        clearJoy();
    });
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
            pressedKeys.forEach(keyUp);
            Array.from(pressedMouse).forEach(mouseUp);
            clearJoy();
        }
    });
    setInterval(sync, 120);
})();
