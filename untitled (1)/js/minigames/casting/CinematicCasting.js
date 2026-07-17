export class CinematicCasting {
    constructor(eventManager, onSuccess) {
        this.events = eventManager;
        this.onSuccess = onSuccess;
        
        this.layerStations = document.querySelector('.layer.main-stations');
        this.forge = document.getElementById('station-forge');
        this.scene = document.getElementById('scene');
        
        this.active = false;
        
        // Single master timeline timer in seconds
        this.startTime = null;
        
        this.fillAmount = 0;
        this.crucibleRot = 0;
        this.soundTriggers = {}; // Prevents double-firing sounds in timeline frames
        
        // Physics Simulation Variables
        this.pivotX = 0;
        this.pivotY = 0;
        this.lastPivotX = 0;
        this.lastPivotY = 0;
        this.lastPivotSpeedX = 0;
        this.pivotAccelX = 0;
        
        this.swingAngle = 0;       // in radians
        this.swingVelocity = 0;    // in rad/s
        this.swingLength = 120;    // pixels
        this.gravity = 980;        // pixels/s^2
        this.damping = 2.5;        // damping coefficient
        
        this.lastFrameTime = Date.now();
        this.droplets = [];
        this.cameraScale = 1.0;
        this.cameraTX = 0;
        this.cameraTY = 0;
        
        // Synchronized physical transforms
        this.swordX = 0;
        this.swordY = 0;
        this.swordRot = 0;
        this.tongsX = 0;
        this.tongsY = 0;
        this.tongsRot = 0;
        
        this.timeouts = [];
        this.animationFrameId = null;
        
        // Flags para logs de depuração únicos exigidos
        this.loggedCastingStarted = false;
        this.loggedCadinhoSaiu = false;
        this.loggedMoldeAbriu = false;
        this.loggedEspadaCriada = false;
        this.loggedCastingFinished = false;
        this.loggedBladeSpawned = false;
        
        this.createDOM();
    }
    
    createDOM() {
        this.container = document.createElement('div');
        this.container.className = 'casting-environment';
        
        // Ambient Light Overlay for dynamic heat glow
        this.ambientLight = document.createElement('div');
        this.ambientLight.className = 'casting-ambient-light';
        const atmosphere = document.querySelector('.layer.atmosphere');
        if (atmosphere) {
            atmosphere.appendChild(this.ambientLight);
        }
        
        this.container.innerHTML = `
            <!-- Rails for Crucible sliding -->
            <div class="forge-rails"></div>

            <!-- The Drawer and Mold -->
            <div class="casting-drawer">
                <div class="mold-base">
                    <!-- Vibrating bolts/screws -->
                    <div class="mold-screw screw-top-left"></div>
                    <div class="mold-screw screw-top-right"></div>
                    <div class="mold-screw screw-bottom-left"></div>
                    <div class="mold-screw screw-bottom-right"></div>

                    <div class="mold-cavity sword-shape">
                        <div class="mold-fill"></div>
                    </div>
                    
                    <!-- High-fidelity heat conduction projection outside closed mold -->
                    <div class="mold-heat-projection sword-shape">
                        <div class="heat-fill"></div>
                    </div>

                    <div class="mold-solidified sword-shape hidden">
                        <!-- Jagged flashings / rebarbas -->
                        <div class="sword-rebarba"></div>
                    </div>
                    <!-- Mold halves start closed! -->
                    <div class="mold-half mold-left"></div>
                    <div class="mold-half mold-right"></div>
                    <div class="mold-funnel"></div>
                </div>
            </div>
            
            <!-- Crucible Clamping Tongs -->
            <div class="casting-crucible-tongs">
                <div class="crucible-tong-shaft"></div>
                <div class="crucible-tong-left"></div>
                <div class="crucible-tong-right"></div>
            </div>

            <!-- The Crucible -->
            <div class="casting-crucible">
                <div class="crucible-body">
                    <div class="crucible-lip"></div>
                    <div class="crucible-metal">
                        <div class="metal-glow"></div>
                        <div class="metal-bubbles"></div>
                    </div>
                </div>
            </div>
            
            <!-- Pouring Stream -->
            <div class="casting-stream"></div>
            
            <!-- Sword Heavy Tongs -->
            <div class="casting-tongs">
                <div class="tong-shaft"></div>
                <div class="tong-left"></div>
                <div class="tong-right"></div>
            </div>
        `;
        
        this.layerStations.appendChild(this.container);
        
        this.elements = {
            drawer: this.container.querySelector('.casting-drawer'),
            mold: this.container.querySelector('.mold-base'),
            moldFill: this.container.querySelector('.mold-fill'),
            heatFill: this.container.querySelector('.heat-fill'),
            moldSolidified: this.container.querySelector('.mold-solidified'),
            moldLeft: this.container.querySelector('.mold-left'),
            moldRight: this.container.querySelector('.mold-right'),
            moldScrews: this.container.querySelectorAll('.mold-screw'),
            crucible: this.container.querySelector('.casting-crucible'),
            crucibleMetal: this.container.querySelector('.crucible-metal'),
            stream: this.container.querySelector('.casting-stream'),
            tongs: this.container.querySelector('.casting-tongs'),
            crucibleTongs: this.container.querySelector('.casting-crucible-tongs'),
            rails: this.container.querySelector('.forge-rails')
        };
        
        // Dynamically compute absolute positions relative to main main-stations layer
        const forgeRect = this.forge.getBoundingClientRect();
        const layerRect = this.layerStations.getBoundingClientRect();
        
        this.crucibleStartX = (forgeRect.left - layerRect.left) + 40;
        this.crucibleStartY = (forgeRect.top - layerRect.top) + 60;
        
        // Set rails position directly
        this.elements.rails.style.left = `${this.crucibleStartX - 10}px`;
        this.elements.rails.style.top = `${this.crucibleStartY + 65}px`;
        this.elements.rails.style.width = '120px';
        
        this.crucibleX = this.crucibleStartX;
        this.crucibleY = this.crucibleStartY;
        
        this.pivotX = this.crucibleStartX;
        this.pivotY = this.crucibleStartY;
        this.lastPivotX = this.pivotX;
        this.lastPivotY = this.pivotY;
        
        // Drawer is positioned at 0 from start (the mold is already waiting)
        this.elements.drawer.style.transform = 'translateY(0)';
        this.elements.drawer.classList.add('open');
        
        this.updateTransforms();
    }
    
    start() {
        this.active = true;
        this.startTime = Date.now();
        this.lastFrameTime = Date.now();
        this.soundTriggers = {};
        
        // Log exigido
        console.log("Casting Animation Started");
        
        // Hide the anvil completely during casting
        const anvil = document.getElementById('station-anvil');
        if (anvil) {
            anvil.classList.add('casting-hidden');
            anvil.classList.remove('casting-fade-in');
        }
        
        // Make crucible visible immediately at start
        this.elements.crucible.classList.add('visible');
        this.elements.rails.classList.add('visible');
        
        // Intensify forge ambient fire
        if (this.forge) {
            this.forge.classList.add('forge-white-hot');
        }
        if (this.ambientLight) {
            this.ambientLight.style.opacity = '1';
        }
        
        this.loop();
    }
    
    triggerSound(id, soundName) {
        if (!this.soundTriggers[id]) {
            this.soundTriggers[id] = true;
            this.events.emit('PLAY_SOUND', soundName);
        }
    }
    
    loop() {
        if (!this.active) return;
        
        const now = Date.now();
        const dt = Math.min((now - this.lastFrameTime) / 1000, 0.03); // Cap dt to avoid lag spikes
        this.lastFrameTime = now;
        
        const elapsed = (now - this.startTime) / 1000; // Single master timeline timer in seconds
        
        // Grab positions of mold funnel dynamically
        const moldRect = this.elements.mold.getBoundingClientRect();
        const layerRect = this.layerStations.getBoundingClientRect();
        const funnelX = moldRect.left - layerRect.left + moldRect.width / 2;
        const funnelY = moldRect.top - layerRect.top;
        
        // ----------------------------------------------------------------------
        // DETAILED SINGLE MASTER TIMELINE ENGINE
        // ----------------------------------------------------------------------
        
        // -- 0.0s to 0.5s: Zoom on Forge / Fires burning --
        if (elapsed < 0.5) {
            this.pivotX = this.crucibleStartX;
            this.pivotY = this.crucibleStartY;
            this.crucibleX = this.pivotX;
            this.crucibleY = this.pivotY;
            this.swingAngle = 0;
            this.swingVelocity = 0;
            this.crucibleRot = 0;
        }
        
        // -- 0.5s to 1.5s: Crucible slides slowly on rails out of forge --
        else if (elapsed >= 0.5 && elapsed < 1.5) {
            const ratio = (elapsed - 0.5) / 1.0;
            // Weighted slide curve
            const easeSlide = 1 - Math.pow(1 - ratio, 2);
            
            this.pivotX = this.crucibleStartX + easeSlide * 55;
            this.pivotY = this.crucibleStartY;
            
            this.crucibleX = this.pivotX;
            this.crucibleY = this.pivotY;
            
            // Copper sloshes/waves inside
            this.swingAngle = Math.sin((elapsed - 0.5) * 15) * 0.03;
            
            // Spawn sparks dripping
            if (Math.random() < 0.15) {
                this.spawnSpark(this.crucibleX + 45 + (Math.random() - 0.5) * 15, this.crucibleY + 45);
            }
        }
        
        // -- 1.5s to 1.8s: Stop / Small Pausa of 300ms --
        else if (elapsed >= 1.5 && elapsed < 1.8) {
            this.pivotX = this.crucibleStartX + 55;
            this.pivotY = this.crucibleStartY;
            this.crucibleX = this.pivotX;
            this.crucibleY = this.pivotY;
            
            // Dampen initial slosh
            this.swingAngle *= 0.92;
        }
        
        // -- 1.8s to 3.0s: Heavy tongs enter, clamp (at 2.3s), then lift (at 2.4s) --
        else if (elapsed >= 1.8 && elapsed < 3.0) {
            this.pivotX = this.crucibleStartX + 55;
            this.crucibleX = this.pivotX;
            
            // Tongs enter from top (1.8s to 2.3s)
            if (elapsed < 2.3) {
                const ratio = (elapsed - 1.8) / 0.5;
                const tongY = -450 + (this.crucibleStartY - 265 - (-450)) * ratio;
                this.elements.crucibleTongs.style.display = 'block';
                this.elements.crucibleTongs.style.transform = `translate(${this.crucibleX - 15}px, ${tongY}px)`;
                
                this.pivotY = this.crucibleStartY;
            }
            // Clamp event (2.3s to 2.4s)
            else if (elapsed >= 2.3 && elapsed < 2.4) {
                this.elements.crucibleTongs.classList.add('clamped');
                this.triggerSound('clamp_crucible', 'clank');
                
                this.pivotY = this.crucibleStartY;
                this.elements.crucibleTongs.style.transform = `translate(${this.crucibleX - 15}px, ${this.crucibleStartY - 265}px)`;
            }
            // Lift crucible up (2.4s to 3.0s)
            else {
                const ratio = (elapsed - 2.4) / 0.6;
                const easeLift = ratio < 0.5 ? 4 * ratio * ratio * ratio : 1 - Math.pow(-2 * ratio + 2, 3) / 2;
                
                this.pivotY = this.crucibleStartY - easeLift * 45;
                
                // Vertical impulse sets off physical swinging
                if (!this.impulseApplied) {
                    this.impulseApplied = true;
                    this.swingVelocity = 3.6;
                }
            }
            this.crucibleY = this.pivotY;
        }
        
        // -- 3.0s to 4.5s: Carry crucible slowly to the mold --
        else if (elapsed >= 3.0 && elapsed < 4.5) {
            const ratio = (elapsed - 3.0) / 1.5;
            const easePath = ratio < 0.5 ? 4 * ratio * ratio * ratio : 1 - Math.pow(-2 * ratio + 2, 3) / 2;
            
            // Setup Bezier control points once at t=3.0s
            if (!this.bezierStart) {
                this.bezierStart = { x: this.crucibleStartX + 55, y: this.crucibleStartY - 45 };
                this.bezierControl1 = { x: this.bezierStart.x + 80, y: this.bezierStart.y - 120 };
                this.bezierControl2 = { x: funnelX - 160, y: funnelY - 140 };
                this.bezierEnd = { x: funnelX - 105, y: funnelY - 80 };
            }
            
            const pos = this.getBezierPoint(this.bezierStart, this.bezierControl1, this.bezierControl2, this.bezierEnd, easePath);
            this.pivotX = pos.x;
            this.pivotY = pos.y;
            this.crucibleX = this.pivotX;
            this.crucibleY = this.pivotY;
            
            if (Math.random() < 0.12) {
                this.spawnSpark(this.crucibleX + 45 + (Math.random() - 0.5) * 15, this.crucibleY + 25);
            }
        }
        
        // -- 4.5s to 5.0s: Align carefully over funnel, lower and settle (300ms pause) --
        else if (elapsed >= 4.5 && elapsed < 5.0) {
            const ratio = (elapsed - 4.5) / 0.5;
            
            this.pivotX = funnelX - 105;
            // Settle lowers slightly in the funnel neck
            this.pivotY = (funnelY - 80) + ratio * 22;
            this.crucibleX = this.pivotX;
            this.crucibleY = this.pivotY;
            
            // Strongly dampen active pendulum swing
            this.swingVelocity *= 0.86;
            this.swingAngle *= 0.86;
        }
        
        // -- 5.0s to 5.5s: Pouring starts. Tilt crucible slowly. Flow starts small, then grows. --
        else if (elapsed >= 5.0 && elapsed < 5.5) {
            if (!this.loggedCadinhoSaiu) {
                console.log("Cadinho saiu");
                this.loggedCadinhoSaiu = true;
            }
            const ratio = (elapsed - 5.0) / 0.5;
            this.crucibleRot = ratio * 48;
            
            // Stream begins at 5.2s and grows
            if (elapsed >= 5.2) {
                this.elements.stream.style.opacity = '1';
                const sX = this.crucibleX + 86;
                const sY = this.crucibleY + 23;
                this.elements.stream.style.transform = `translate(${sX}px, ${sY}px)`;
                
                const streamHeight = funnelY - sY + 12;
                this.elements.stream.style.height = `${streamHeight}px`;
                
                // Growing flow width
                const growthRatio = (elapsed - 5.2) / 0.3;
                const streamWidth = Math.max(2 + growthRatio * 12, 2);
                this.elements.stream.style.width = `${streamWidth}px`;
                
                this.triggerSound('pour_start', 'sizzle');
            }
        }
        
        // -- 5.5s to 7.5s: Metal fills the closed mold. Glow slowly travels from bottom to top. --
        else if (elapsed >= 5.5 && elapsed < 7.5) {
            this.crucibleRot = 48;
            const ratio = (elapsed - 5.5) / 2.0;
            
            // Stream continues fully
            const sX = this.crucibleX + 86;
            const sY = this.crucibleY + 23;
            this.elements.stream.style.transform = `translate(${sX}px, ${sY}px)`;
            
            const streamHeight = funnelY - sY + 12;
            this.elements.stream.style.height = `${streamHeight}px`;
            
            const flowNoise = Math.sin(now * 0.03) * 1.5;
            this.elements.stream.style.width = `${14 + flowNoise}px`;
            
            // Progress filling
            this.fillAmount = ratio * 100;
            this.elements.moldFill.style.height = `${this.fillAmount}%`;
            
            // Highlight thermal conduction on the outside of the closed mold!
            this.elements.heatFill.style.opacity = '1.0';
            this.elements.heatFill.style.height = `${this.fillAmount}%`;
            
            // Sputtering sound and sparks
            if (Math.random() < 0.35) {
                this.spawnSpark(sX + 5 + (Math.random() - 0.5) * 8, funnelY);
                this.events.emit('PLAY_SOUND', 'sizzle');
            }
            if (Math.random() < 0.22) {
                this.spawnSmoke(sX + 5 + (Math.random() - 0.5) * 15, funnelY - 10);
            }
        }
        
        // -- 7.5s to 8.5s: Stream tapers, tilts back, final drops fall, tongs release & retract, crucible slides back --
        else if (elapsed >= 7.5 && elapsed < 8.5) {
            const ratio = (elapsed - 7.5) / 1.0;
            
            // Crucible tilts back
            this.crucibleRot = (1 - ratio) * 48;
            
            // Stream narrows down and vanishes
            const streamWidth = Math.max(14 * (1 - ratio * 1.8), 0);
            if (streamWidth > 1.5) {
                this.elements.stream.style.width = `${streamWidth}px`;
                const sX = this.crucibleX + 86;
                const sY = this.crucibleY + 23;
                this.elements.stream.style.transform = `translate(${sX}px, ${sY}px)`;
            } else {
                this.elements.stream.style.opacity = '0';
            }
            
            // Spawn dripping droplets
            if (elapsed < 8.0 && Math.random() < 0.22) {
                const sX = this.crucibleX + 86;
                const sY = this.crucibleY + 23;
                this.spawnDroplet(sX + 2, sY, funnelY);
            }
            
            // At 8.1s, release clamping tongs and retract
            if (elapsed >= 8.1) {
                this.elements.crucibleTongs.classList.remove('clamped');
                this.triggerSound('release_crucible', 'clank');
                
                const retractRatio = (elapsed - 8.1) / 0.4;
                const tongY = (this.crucibleStartY - 265) - retractRatio * 400;
                this.elements.crucibleTongs.style.transform = `translate(${this.crucibleX - 15}px, ${tongY}px)`;
                
                // Return crucible back to starting point
                const slideRatio = Math.min(retractRatio, 1.0);
                this.pivotX = (funnelX - 105) + slideRatio * (this.crucibleStartX - (funnelX - 105));
                this.pivotY = (funnelY - 58) + slideRatio * (this.crucibleStartY - (funnelY - 58));
                this.crucibleX = this.pivotX;
                this.crucibleY = this.pivotY;
            }
        }
        
        // -- 8.5s to 10.5s: Stand still. Smoke rising, metal cools, glow dims. --
        else if (elapsed >= 8.5 && elapsed < 10.5) {
            // Hide crucible completely
            this.elements.crucible.classList.remove('visible');
            this.elements.crucibleTongs.style.display = 'none';
            this.elements.rails.classList.remove('visible');
            if (this.forge) {
                this.forge.classList.remove('forge-white-hot');
            }
            
            const coolRatio = (elapsed - 8.5) / 2.0;
            
            // Dim thermal conduction layer
            this.elements.heatFill.style.opacity = `${1.0 - coolRatio}`;
            this.elements.heatFill.style.filter = `blur(${4 + coolRatio * 4}px) brightness(${1.0 - coolRatio * 0.7})`;
            
            // Slowly rising smoke
            if (Math.random() < 0.25) {
                const mX = moldRect.left - layerRect.left + moldRect.width / 2;
                const mY = moldRect.top - layerRect.top + moldRect.height / 2;
                this.spawnSmoke(mX + (Math.random() - 0.5) * 50, mY + (Math.random() - 0.5) * 140);
                if (Math.random() < 0.3) {
                    this.events.emit('PLAY_SOUND', 'sizzle');
                }
            }
            
            // Low-frequency cooling vibration shake
            const shakeIntensity = Math.max(3 * (1 - coolRatio), 0);
            this.cameraScale = 1.0;
            this.cameraTX = (Math.random() - 0.5) * shakeIntensity;
            this.cameraTY = (Math.random() - 0.5) * shakeIntensity;
        }
        
        // -- 10.5s to 12.0s: Mold screws vibrate (10.5 to 11.0), then halves slide open sluggishly (11.0 to 12.0) --
        else if (elapsed >= 10.5 && elapsed < 12.0) {
            // Vibration (10.5s to 11.0s)
            if (elapsed < 11.0) {
                this.elements.moldScrews.forEach(screw => screw.classList.add('shaking'));
                this.triggerSound('screws_shake', 'clank');
                
                // Screws rattle camera
                this.cameraTX = (Math.random() - 0.5) * 2;
                this.cameraTY = (Math.random() - 0.5) * 2;
            }
            // Sliding open (11.0s to 12.0s)
            else {
                if (!this.loggedMoldeAbriu) {
                    console.log("Molde abriu");
                    this.loggedMoldeAbriu = true;
                }
                if (!this.loggedEspadaCriada) {
                    console.log("Espada criada");
                    this.loggedEspadaCriada = true;
                }
                this.elements.moldScrews.forEach(screw => screw.classList.remove('shaking'));
                this.triggerSound('mold_gears', 'gears');
                
                const openRatio = (elapsed - 11.0) / 1.0;
                // Weighted slow opening
                const easeOpen = openRatio < 0.5 ? 4 * openRatio * openRatio * openRatio : 1 - Math.pow(-2 * openRatio + 2, 3) / 2;
                
                this.elements.moldLeft.style.transform = `translateX(${-easeOpen * 65}px)`;
                this.elements.moldRight.style.transform = `translateX(${easeOpen * 65}px)`;
                
                // Hide fill and reveal rough hot solid sword
                this.elements.moldFill.style.display = 'none';
                this.elements.moldSolidified.classList.remove('hidden');
                
                // Camera remains perfectly flat with no zoom
                this.cameraScale = 1.0;
                this.cameraTX = 0;
                this.cameraTY = 0;
            }
            
            // Sword sits stationary in the mold
            this.swordX = funnelX - 30;
            this.swordY = funnelY + 110;
            this.swordRot = 0;
            
            // Tongs are waiting above
            this.tongsX = funnelX - 60;
            this.tongsY = -450;
            this.tongsRot = 0;
        }
        
        // -- 12.0s to 13.5s: Player observes the red-hot sword. Smoke and rebarba glow. --
        else if (elapsed >= 12.0 && elapsed < 13.5) {
            this.cameraScale = 1.0;
            this.cameraTX = 0;
            this.cameraTY = 0;
            
            // Intense volcanic smoke
            if (Math.random() < 0.2) {
                const mX = moldRect.left - layerRect.left + moldRect.width / 2;
                const mY = moldRect.top - layerRect.top + moldRect.height / 2;
                this.spawnSmoke(mX + (Math.random() - 0.5) * 30, mY + (Math.random() - 0.5) * 100);
            }
            
            this.swordX = funnelX - 30;
            this.swordY = funnelY + 110;
            this.swordRot = 0;
            
            this.tongsX = funnelX - 60;
            this.tongsY = -450;
            this.tongsRot = 0;
        }
        
        // -- 13.5s to 15.0s: Heavy tongs descend (13.5s to 14.0s), lock on hilt (14.0s), lift up (14.0s to 15.0s) --
        else if (elapsed >= 13.5 && elapsed < 15.0) {
            if (!this.loggedCastingFinished) {
                console.log("Casting Finished");
                this.loggedCastingFinished = true;
                this.events.emit('FORGE_CASTING_COMPLETE');
            }
            this.cameraScale = 1.0;
            this.cameraTX = 0;
            this.cameraTY = 0;
            
            // Descend tongs (13.5 to 14.0)
            if (elapsed < 14.0) {
                const ratio = (elapsed - 13.5) / 0.5;
                const tongY = -450 + (funnelY - 45 - (-450)) * ratio;
                
                this.tongsX = funnelX - 60;
                this.tongsY = tongY;
                this.tongsRot = 0;
                
                this.swordX = funnelX - 30;
                this.swordY = funnelY + 110;
                this.swordRot = 0;
                
                this.pivotX = funnelX;
                this.pivotY = funnelY + 110;
            }
            // Clamp and lift up (14.0 to 15.0)
            else {
                this.elements.tongs.classList.add('clamped');
                this.triggerSound('clamp_sword', 'clank');
                this.elements.moldSolidified.classList.add('grabbed');
                
                const ratio = (elapsed - 14.0) / 1.0;
                const easeLift = ratio < 0.5 ? 4 * ratio * ratio * ratio : 1 - Math.pow(-2 * ratio + 2, 3) / 2;
                
                this.pivotX = funnelX;
                this.pivotY = (funnelY + 110) - (easeLift * 100);
                
                // Falling ashes
                if (Math.random() < 0.2) {
                    this.spawnSpark(this.pivotX + (Math.random() - 0.5) * 20, this.pivotY + 80);
                }
                
                // Close mold halves
                const closeRatio = Math.min((elapsed - 14.0) / 0.5, 1.0);
                const easeClose = 1 - (closeRatio < 0.5 ? 4 * closeRatio * closeRatio * closeRatio : 1 - Math.pow(-2 * closeRatio + 2, 3) / 2);
                this.elements.moldLeft.style.transform = `translateX(${-easeClose * 65}px)`;
                this.elements.moldRight.style.transform = `translateX(${easeClose * 65}px)`;
                
                // Slide drawer downward out of screen starting at 14.3s
                if (elapsed >= 14.3) {
                    const slideRatio = Math.min((elapsed - 14.3) / 0.7, 1.0);
                    const easeSlide = slideRatio * slideRatio; // accelerating downward
                    this.elements.drawer.style.transform = `translateY(${easeSlide * 600}px)`;
                }
                
                const swingDeg = this.swingAngle * 180 / Math.PI;
                this.swordX = this.pivotX - 30;
                this.swordY = this.pivotY;
                this.swordRot = swingDeg;
                
                this.tongsX = this.pivotX - 60;
                this.tongsY = this.pivotY - 250;
                this.tongsRot = swingDeg;
            }
        }
        
        // -- 15.0s to 17.5s: Carry sword to the anvil via Bezier trajectory --
        else if (elapsed >= 15.0 && elapsed < 17.5) {
            const ratio = (elapsed - 15.0) / 2.5;
            const easePath = ratio < 0.5 ? 4 * ratio * ratio * ratio : 1 - Math.pow(-2 * ratio + 2, 3) / 2;
            
            const anvilRect = document.getElementById('station-anvil').getBoundingClientRect();
            const anvilX = anvilRect.left - layerRect.left + anvilRect.width / 2;
            const anvilY = anvilRect.top - layerRect.top - 20;
            
            if (!this.anvilBezierStart) {
                this.anvilBezierStart = { x: funnelX, y: funnelY + 10 };
                this.anvilBezierControl1 = { x: funnelX - 120, y: funnelY - 140 };
                this.anvilBezierControl2 = { x: anvilX + 120, y: anvilY - 140 };
                this.anvilBezierEnd = { x: anvilX, y: anvilY };
                
                // Hide drawer mold completely
                this.elements.drawer.style.display = 'none';
                
                // Show the anvil now! Let it fade in nicely!
                const anvil = document.getElementById('station-anvil');
                if (anvil) {
                    anvil.classList.remove('casting-hidden');
                    anvil.classList.add('casting-fade-in');
                }
                
                // No camera zoom change, we stay at camera-zoom-forge zoom
                
                // Hide panel-forge UI panel so there's absolutely no layout/visual overlay clutter
                const panelForge = document.getElementById('panel-forge');
                if (panelForge) {
                    panelForge.classList.add('hidden');
                }
            }
            
            const pos = this.getBezierPoint(this.anvilBezierStart, this.anvilBezierControl1, this.anvilBezierControl2, this.anvilBezierEnd, easePath);
            this.pivotX = pos.x;
            this.pivotY = pos.y;
            
            // Keep cameraScale flat and only use a gentle smooth horizontal pan (TX)
            this.cameraScale = 1.0;
            this.cameraTX = (pos.x - this.anvilBezierStart.x) * -0.05;
            this.cameraTY = 0;
            
            // Spawn sparks/smoke along path
            if (Math.random() < 0.2) {
                this.spawnSpark(this.pivotX + (Math.random() - 0.5) * 15, this.pivotY + 60);
            }
            if (Math.random() < 0.15) {
                this.spawnSmoke(this.pivotX + (Math.random() - 0.5) * 15, this.pivotY + 40);
            }
            
            const swingDeg = this.swingAngle * 180 / Math.PI;
            
            // Start rotating the sword to horizontal (90deg) between ratio 0.6 (t=16.5s) and 1.0 (t=17.5s)
            if (ratio >= 0.6) {
                const rotRatio = (ratio - 0.6) / 0.4;
                const easeRot = rotRatio < 0.5 ? 4 * rotRatio * rotRatio * rotRatio : 1 - Math.pow(-2 * rotRatio + 2, 3) / 2;
                
                this.swordRot = (swingDeg * (1 - easeRot)) + (90 * easeRot);
                this.tongsRot = (swingDeg * (1 - easeRot)) + (90 * easeRot);
                
                // Adjust sword position so the tip hits first
                this.swordX = this.pivotX - 30;
                this.swordY = this.pivotY + easeRot * 35;
                
                this.tongsX = this.pivotX - 60 - easeRot * 35;
                this.tongsY = this.pivotY - 250 + easeRot * 250;
                
                // Tip touches at rotRatio = 0.4 (approx 16.8s)
                if (rotRatio >= 0.4) {
                    this.triggerSound('tip_touch', 'clank');
                    if (Math.random() < 0.1) {
                        this.spawnSpark(anvilX, anvilY + 20);
                    }
                }
            } else {
                this.swordRot = swingDeg;
                this.tongsRot = swingDeg;
                this.swordX = this.pivotX - 30;
                this.swordY = this.pivotY;
                this.tongsX = this.pivotX - 60;
                this.tongsY = this.pivotY - 250;
            }
        }
        
        // -- 17.5s or later: Settle onto anvil top, release and finish --
        else if (elapsed >= 17.5) {
            const ratio = Math.min((elapsed - 17.5) / 1.0, 1.0);
            const easePlace = ratio < 0.5 ? 4 * ratio * ratio * ratio : 1 - Math.pow(-2 * ratio + 2, 3) / 2;
            
            const anvilRect = document.getElementById('station-anvil').getBoundingClientRect();
            const anvilX = anvilRect.left - layerRect.left + anvilRect.width / 2;
            const anvilY = anvilRect.top - layerRect.top - 20;
            
            this.pivotX = anvilX;
            this.pivotY = anvilY + easePlace * 75;
            
            this.swingAngle *= 0.88;
            this.swingVelocity *= 0.88;
            
            // Sword sits perfectly horizontal on anvil
            this.swordRot = 90;
            this.swordX = anvilX - 30;
            this.swordY = anvilY + 35;
            
            // Release tongs and retract them upwards
            this.elements.tongs.classList.remove('clamped');
            this.triggerSound('anvil_land', 'clank');
            
            // Spark and camera shake at landing (ratio < 0.3)
            if (ratio < 0.3) {
                if (Math.random() < 0.4) {
                    this.spawnSpark(anvilX - 45, anvilY + 25);
                    this.spawnSpark(anvilX + 45, anvilY + 25);
                }
                this.cameraTX = (Math.random() - 0.5) * 8;
                this.cameraTY = (Math.random() - 0.5) * 8;
            } else {
                this.cameraScale = 1.0;
                this.cameraTX *= 0.85;
                this.cameraTY *= 0.85;
            }
            
            // Slowly rising hot smoke from the sword
            if (Math.random() < 0.25) {
                this.spawnSmoke(anvilX + (Math.random() - 0.5) * 80, anvilY + 25);
            }
            
            // Retract tongs upward out of screen
            const retractRatio = easePlace;
            this.tongsX = anvilX - 60 - 35;
            this.tongsY = (anvilY) - (retractRatio * 500);
            this.tongsRot = 90;
            
            if (ratio >= 1.0) {
                if (!this.loggedBladeSpawned) {
                    console.log("Blade Spawned");
                    this.loggedBladeSpawned = true;
                }
                this.triggerSound('release_sword', 'clank');
                this.cleanup();
                if (this.onSuccess) this.onSuccess(100);
            }
        }
        
        // ----------------------------------------------------------------------
        // PHYSICS INTEGRATION ENGINE (NEWTONIAN SOLVER FOR SWING ANGLE)
        // ----------------------------------------------------------------------
        const speedX = (this.pivotX - this.lastPivotX) / dt;
        this.pivotAccelX = (speedX - this.lastPivotSpeedX) / 0.12; // low-pass filter
        
        this.lastPivotX = this.pivotX;
        this.lastPivotSpeedX = speedX;
        
        const angAcc = -(this.gravity / this.swingLength) * Math.sin(this.swingAngle) 
                       - (this.pivotAccelX / this.swingLength) * Math.cos(this.swingAngle) 
                       - this.damping * this.swingVelocity;
                       
        this.swingVelocity += angAcc * dt;
        this.swingAngle += this.swingVelocity * dt;
        
        // Update components
        this.updateTransforms();
        
        // Update falling liquid droplets
        this.updateDroplets(dt);
        
        // Apply camera shake & zoom translations
        if (this.container) {
            this.container.style.transform = `scale(${this.cameraScale}) translate(${this.cameraTX}px, ${this.cameraTY}px)`;
        }
        
        this.animationFrameId = requestAnimationFrame(() => this.loop());
    }
    
    updateTransforms() {
        const rotDeg = this.crucibleRot + (this.swingAngle * 180 / Math.PI);
        
        // Update Crucible Position & Rotation
        this.elements.crucible.style.transform = `translate(${this.pivotX - 55}px, ${this.pivotY - 30}px) rotate(${rotDeg}deg)`;
        
        // Tongs follow crucible center perfectly
        const elapsed = (Date.now() - this.startTime) / 1000;
        if (elapsed >= 3.0 && elapsed < 8.5) {
            this.elements.crucibleTongs.style.transform = `translate(${this.pivotX - 70}px, ${this.pivotY - 265}px) rotate(${this.swingAngle * 180 / Math.PI}deg)`;
        }
        
        // Counter-act fluid to remain perfectly horizontal
        if (this.elements.crucibleMetal) {
            this.elements.crucibleMetal.style.transform = `rotate(${-rotDeg}deg) scaleY(1.04)`;
        }
        
        // Update Sword & Sword Tongs Position
        if (elapsed >= 13.5 && elapsed < 18.5) {
            this.elements.tongs.style.left = `${this.tongsX}px`;
            this.elements.tongs.style.transform = `translateY(${this.tongsY}px) rotate(${this.tongsRot}deg)`;
            
            this.elements.moldSolidified.style.left = `${this.swordX}px`;
            this.elements.moldSolidified.style.top = `${this.swordY}px`;
            this.elements.moldSolidified.style.transformOrigin = '50% 15px';
            this.elements.moldSolidified.style.transform = `rotate(${this.swordRot}deg)`;
        }
    }
    
    getBezierPoint(p0, p1, p2, p3, t) {
        const mt = 1 - t;
        return {
            x: mt*mt*mt * p0.x + 3*mt*mt * t * p1.x + 3*mt * t*t * p2.x + t*t*t * p3.x,
            y: mt*mt*mt * p0.y + 3*mt*mt * t * p1.y + 3*mt * t*t * p2.y + t*t*t * p3.y
        };
    }
    
    spawnSpark(x, y) {
        if (!this.container) return;
        const spark = document.createElement('div');
        spark.className = 'spark-particle';
        spark.style.left = `${x}px`;
        spark.style.top = `${y}px`;
        spark.style.setProperty('--dx', `${(Math.random() - 0.5) * 160}px`);
        spark.style.setProperty('--dy', `${-Math.random() * 90 - 30}px`);
        this.container.appendChild(spark);
        
        const tId = setTimeout(() => {
            spark.remove();
            this.timeouts = this.timeouts.filter(t => t !== tId);
        }, 900);
        this.timeouts.push(tId);
    }
    
    spawnSmoke(x, y) {
        if (!this.container) return;
        const smoke = document.createElement('div');
        smoke.className = 'smoke-particle';
        smoke.style.left = `${x}px`;
        smoke.style.top = `${y}px`;
        smoke.style.setProperty('--smoke-dx', `${(Math.random() - 0.5) * 60}px`);
        this.container.appendChild(smoke);
        
        const tId = setTimeout(() => {
            smoke.remove();
            this.timeouts = this.timeouts.filter(t => t !== tId);
        }, 1800);
        this.timeouts.push(tId);
    }
    
    spawnDroplet(x, y, targetY) {
        const droplet = document.createElement('div');
        droplet.className = 'casting-droplet';
        droplet.style.left = `${x}px`;
        droplet.style.top = `${y}px`;
        this.container.appendChild(droplet);
        
        this.droplets.push({
            el: droplet,
            x: x,
            y: y,
            targetY: targetY,
            vy: 200,
            g: 980
        });
    }
    
    updateDroplets(dt) {
        for (let i = this.droplets.length - 1; i >= 0; i--) {
            const d = this.droplets[i];
            d.vy += d.g * dt;
            d.y += d.vy * dt;
            
            d.el.style.transform = `translateY(${d.y - parseFloat(d.el.style.top)}px)`;
            
            if (d.y >= d.targetY) {
                this.spawnSpark(d.x, d.targetY);
                this.events.emit('PLAY_SOUND', 'sizzle');
                d.el.remove();
                this.droplets.splice(i, 1);
            }
        }
    }
    
    cleanup() {
        this.active = false;
        
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        
        if (this.timeouts) {
            this.timeouts.forEach(clearTimeout);
            this.timeouts = [];
        }
        
        if (this.container) {
            this.container.remove();
        }
        if (this.ambientLight) {
            this.ambientLight.remove();
        }
        if (this.forge) {
            this.forge.classList.remove('forge-white-hot');
        }
        
        this.droplets.forEach(d => d.el.remove());
        this.droplets = [];
    }
}
