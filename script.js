const connectBtn = document.getElementById('connectBtn');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');

const riskScoreEl = document.getElementById('riskScore');
const riskCircle = document.getElementById('riskCircle');
const cropNameEl = document.getElementById('cropName');
const aiEventEl = document.getElementById('aiEvent');
const etaDaysEl = document.getElementById('etaDays');

const fanStatusEl = document.getElementById('fanStatus');
const fanIcon = document.getElementById('fanIcon');

const alertBanner = document.getElementById('alertBanner');
const alertTitle = document.getElementById('alertTitle');
const alertMessage = document.getElementById('alertMessage');
const pathogenDescEl = document.getElementById('pathogenDesc');

const tempVal = document.getElementById('tempVal');
const humVal = document.getElementById('humVal');

const SERVICE_UUID = '12345678-1234-5678-1234-56789abcdef0';
const CHAR_TEMP = '12345678-1234-5678-1234-56789abcdef1';
const CHAR_HUM = '12345678-1234-5678-1234-56789abcdef2';
const CHAR_RISK = '12345678-1234-5678-1234-56789abcdef3';
const CHAR_TEXT = '12345678-1234-5678-1234-56789abcdef4';

const pathogenIntelligence = {
    "black mold": "<strong>Aspergillus niger</strong> thrives in high heat and extreme humidity (>75%). It causes rapid, dark fuzzy decay on the exterior layers. Immediate ventilation required.",
    "neck rot": "<strong>Botrytis allii</strong> develops when crops are harvested in wet conditions and stored poorly. Extremely high moisture risk. Inspect necks for softening.",
    "soft rot": "<strong>Erwinia carotovora</strong> causes rapid bacterial maceration of tissues. Highly contagious in wet, warm conditions.",
    "basal rot": "<strong>Fusarium oxysporum</strong> is a soil-borne fungal infection that progresses rapidly in warm storage.",
    "sprouting": "Dormancy broken due to temperature fluctuations. Quality degrades rapidly as the bulb consumes its own energy.",
    "mass loss": "Critically low humidity is causing desiccation, shriveling, and irreversible weight/water loss.",
    "chilling": "Temperatures dropping below safe physiological thresholds, causing cellular damage and internal breakdown.",
    "ok": "<strong>Optimal Storage Environment.</strong> The AI detects no significant risk of pathogen development or physiological disorder.",
    "stable": "<strong>Optimal Storage Environment.</strong> The AI detects no significant risk of pathogen development or physiological disorder.",
    "safe": "<strong>Optimal Storage Environment.</strong> The AI detects no significant risk of pathogen development or physiological disorder."
};

let tempChart, humChart;
const maxDataPoints = 60; // 12 seconds @ 5Hz

function initCharts() {
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = "'Space Grotesk', sans-serif";
    
    const commonOptions = {
        responsive: true, maintainAspectRatio: false, animation: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
            x: { display: false },
            y: { grid: { color: 'rgba(255,255,255,0.05)', drawBorder: false } }
        },
        elements: { point: { radius: 0 }, line: { tension: 0.4, borderWidth: 3 } }
    };

    const ctxTemp = document.getElementById('tempChart').getContext('2d');
    let gradTemp = ctxTemp.createLinearGradient(0, 0, 0, 300);
    gradTemp.addColorStop(0, 'rgba(255, 184, 0, 0.5)');
    gradTemp.addColorStop(1, 'rgba(255, 184, 0, 0.0)');
    
    tempChart = new Chart(ctxTemp, {
        type: 'line',
        data: { labels: [], datasets: [{ data: [], borderColor: '#ffb800', backgroundColor: gradTemp, fill: true }] },
        options: commonOptions
    });

    const ctxHum = document.getElementById('humChart').getContext('2d');
    let gradHum = ctxHum.createLinearGradient(0, 0, 0, 300);
    gradHum.addColorStop(0, 'rgba(0, 240, 255, 0.5)');
    gradHum.addColorStop(1, 'rgba(0, 240, 255, 0.0)');
    
    humChart = new Chart(ctxHum, {
        type: 'line',
        data: { labels: [], datasets: [{ data: [], borderColor: '#00f0ff', backgroundColor: gradHum, fill: true }] },
        options: commonOptions
    });
}
initCharts();

function updateCharts(temp, hum) {
    const now = '';
    tempChart.data.labels.push(now);
    tempChart.data.datasets[0].data.push(temp);
    
    humChart.data.labels.push(now);
    humChart.data.datasets[0].data.push(hum);
    
    if(tempChart.data.labels.length > maxDataPoints) {
        tempChart.data.labels.shift();
        tempChart.data.datasets[0].data.shift();
        humChart.data.labels.shift();
        humChart.data.datasets[0].data.shift();
    }
    tempChart.update();
    humChart.update();
}

connectBtn.addEventListener('click', async () => {
    try {
        connectBtn.textContent = "Scanning...";
        const device = await navigator.bluetooth.requestDevice({
            filters: [{ name: 'AlliumGuard' }],
            optionalServices: [SERVICE_UUID]
        });
        
        connectBtn.textContent = "Pairing...";
        const server = await device.gatt.connect();
        const service = await server.getPrimaryService(SERVICE_UUID);
        
        const chars = await Promise.all([
            service.getCharacteristic(CHAR_TEMP),
            service.getCharacteristic(CHAR_HUM),
            service.getCharacteristic(CHAR_RISK),
            service.getCharacteristic(CHAR_TEXT)
        ]);

        for(let c of chars) {
            await c.startNotifications();
            c.addEventListener('characteristicvaluechanged', handleNotifications);
        }

        connectBtn.textContent = "Disconnect";
        connectBtn.style.background = "rgba(255,255,255,0.1)";
        connectBtn.style.color = "#fff";
        connectBtn.style.border = "1px solid rgba(255,255,255,0.2)";
        
        statusDot.classList.replace('offline', 'online');
        statusText.textContent = "Live Feed Active";
        statusText.style.color = "var(--neon-green)";

        device.addEventListener('gattserverdisconnected', () => {
            statusDot.classList.replace('online', 'offline');
            statusText.textContent = "Disconnected";
            statusText.style.color = "var(--text-dim)";
            connectBtn.textContent = "Reconnect Device";
            connectBtn.style.background = "transparent";
            connectBtn.style.color = "var(--neon-blue)";
            connectBtn.style.borderColor = "var(--neon-blue)";
        });

    } catch(err) {
        console.error(err);
        connectBtn.textContent = "Connect Device";
        alert("Connection failed. Make sure Bluetooth is enabled and device is nearby.");
    }
});

let currentTemp = 0, currentHum = 0;

function handleNotifications(event) {
    const uuid = event.target.uuid;
    const value = event.target.value;

    if (uuid === CHAR_TEMP) {
        currentTemp = value.getFloat32(0, true);
        tempVal.textContent = currentTemp.toFixed(1);
    } 
    else if (uuid === CHAR_HUM) {
        currentHum = value.getFloat32(0, true);
        humVal.textContent = currentHum.toFixed(0);
        updateCharts(currentTemp, currentHum);
    }
    else if (uuid === CHAR_RISK) {
        let risk = value.getFloat32(0, true);
        if (risk < 0) risk = 0; if (risk > 100) risk = 100;
        
        riskScoreEl.textContent = risk.toFixed(0) + "%";
        
        // Calculate stroke dasharray for circle (circumference = 2 * pi * 45 = ~283)
        const dashArray = (risk / 100) * 283;
        riskCircle.setAttribute('stroke-dasharray', `${dashArray}, 283`);
        
        riskCircle.classList.remove('safe', 'warn', 'danger');
        if(risk < 40) riskCircle.classList.add('safe');
        else if(risk < 75) riskCircle.classList.add('warn');
        else riskCircle.classList.add('danger');
    }
    else if (uuid === CHAR_TEXT) {
        const text = new TextDecoder().decode(value);
        const parts = text.split('|').map(p => p.trim());
        if(parts.length >= 4) {
            cropNameEl.textContent = parts[0];
            const eventStr = parts[1];
            aiEventEl.textContent = eventStr;
            etaDaysEl.textContent = parts[2].replace('ETA:', '').trim();
            
            const fanState = parts[3].replace('Fan:', '').trim();
            fanStatusEl.textContent = fanState;
            
            if (fanState.includes('ON') || fanState.includes('COOLDOWN')) {
                fanIcon.classList.add('fan-on');
                fanStatusEl.classList.add('on');
            } else {
                fanIcon.classList.remove('fan-on');
                fanStatusEl.classList.remove('on');
            }

            updateAlerts(eventStr, parts[2], fanState);
            updatePathogenIntelligence(eventStr);
        }
    }
}

function updatePathogenIntelligence(eventStr) {
    const eventLower = eventStr.toLowerCase();
    let desc = "Environmental risk profile is being generated...";
    
    for (const [key, value] of Object.entries(pathogenIntelligence)) {
        if (eventLower.includes(key)) {
            desc = value;
            break;
        }
    }
    pathogenDescEl.innerHTML = desc;
}

function updateAlerts(eventStr, eta, fan) {
    const eventLower = eventStr.toLowerCase();
    
    if (eventLower.includes('safe') || eventLower.includes('stable') || eventStr === 'OK') {
        alertBanner.classList.add('hidden');
    } 
    else if (eventLower.includes('risk') || eventLower.includes('loss') || eventLower.includes('chilling')) {
        alertBanner.classList.remove('hidden');
        alertBanner.style.background = 'linear-gradient(90deg, rgba(245, 158, 11, 0.15) 0%, transparent 100%)';
        alertBanner.style.borderLeftColor = 'var(--neon-yellow)';
        document.querySelector('.alert-icon-large').style.filter = 'drop-shadow(0 0 15px var(--neon-yellow))';
        alertTitle.textContent = "WARNING: UPCOMING CAUSE";
        alertTitle.style.color = 'var(--neon-yellow)';
        alertMessage.innerHTML = `<strong>Deviation Detected:</strong> Environment trending towards <strong>${eventStr}</strong>.<br><strong>Mitigation:</strong> Ensure ${fan} automation is functioning. Spoilage ${eta}.`;
    } 
    else {
        alertBanner.classList.remove('hidden');
        alertBanner.style.background = 'linear-gradient(90deg, rgba(255, 42, 42, 0.15) 0%, transparent 100%)';
        alertBanner.style.borderLeftColor = 'var(--neon-red)';
        document.querySelector('.alert-icon-large').style.filter = 'drop-shadow(0 0 15px var(--neon-red))';
        alertTitle.textContent = "CRITICAL PATHOGEN ALERT";
        alertTitle.style.color = 'var(--neon-red)';
        alertMessage.innerHTML = `<strong>Immediate Action Required!</strong> Active prediction of <strong>${eventStr}</strong>.<br><strong>Action:</strong> Isolate produce and force maximum cooling/ventilation.`;
    }
}
