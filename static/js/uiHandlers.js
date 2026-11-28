import state from './state.js';

const startServerBtn = document.getElementById('startServerBtn');
const stopServerBtn = document.getElementById('stopServerBtn');
const restartServerBtn = document.getElementById('restartServerBtn');
const serverBindSelect = document.getElementById('serverBind');
const serverPortInput = document.getElementById('serverPort');

function setActiveButton(selectedButton, buttons) {
    buttons.forEach(button => button.classList.toggle('active', button === selectedButton));
}

function updateBandwidthVisibility() {
    document.getElementById('bandwidth-field').style.display =
        state.protocol === 'udp' ? 'block' : 'none';
}

function readStoredValue(key) {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function storeValue(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch {
        // The UI still works when browser storage is unavailable.
    }
}

async function readJSON(response) {
    const text = await response.text();
    if (!text) return {};
    try {
        return JSON.parse(text);
    } catch {
        throw new Error(`Invalid JSON response (HTTP ${response.status}).`);
    }
}

async function serverRequest(url, payload) {
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await readJSON(response);
    if (!response.ok) {
        throw new Error(data.error || `Request failed (HTTP ${response.status}).`);
    }
    return data;
}

async function updateServerStatus() {
    try {
        const response = await fetch('/iperf_server_status', { cache: 'no-store' });
        const data = await readJSON(response);
        if (!response.ok) throw new Error(data.error || 'Unable to read server status.');

        const isRunning = data.running;
        if (isRunning) {
            const hasBindOption = Array.from(serverBindSelect.options)
                .some(option => option.value === data.bind_address);
            if (!hasBindOption) {
                const option = document.createElement('option');
                option.value = data.bind_address;
                option.textContent = `${data.bind_address} — active`;
                serverBindSelect.appendChild(option);
            }
            serverBindSelect.value = data.bind_address;
            serverPortInput.value = String(data.port);
            state.serverBind = data.bind_address;
            state.serverPort = String(data.port);
        }
        startServerBtn.disabled = isRunning;
        stopServerBtn.disabled = !isRunning;
        restartServerBtn.disabled = !isRunning;
        serverBindSelect.disabled = isRunning;
        serverPortInput.disabled = isRunning;

        const dot = document.querySelector('.status-dot');
        const text = document.querySelector('.status-text');
        dot.classList.remove('status-stopped');
        dot.classList.add('status-running');
        text.textContent = isRunning ? 'iPerf3 Server: Running' : 'iPerf3 Server: Stopped';
        dot.classList.toggle('status-running', isRunning);
        dot.classList.toggle('status-stopped', !isRunning);

        if (isRunning) {
            text.title = `Listening on ${data.bind_address}:${data.port}`;
        } else {
            text.removeAttribute('title');
        }

        window.dispatchEvent(new CustomEvent('iperf-server-status', {
            detail: {
                running: isRunning,
                bindAddress: data.bind_address,
                port: data.port
            }
        }));
    } catch (error) {
        console.error('Error fetching server status:', error);
    }
}

async function loadNetworkInterfaces() {
    const savedAddress = readStoredValue('iperf3ServerBind') || '0.0.0.0';
    const allOption = document.createElement('option');
    allOption.value = '0.0.0.0';
    allOption.textContent = 'All IPv4 interfaces (0.0.0.0)';
    serverBindSelect.replaceChildren(allOption);

    try {
        const response = await fetch('/network_interfaces', { cache: 'no-store' });
        const data = await readJSON(response);
        if (!response.ok) throw new Error(data.error || 'Unable to load network interfaces.');

        data.interfaces.forEach(iface => {
            iface.ips.forEach(address => {
                const option = document.createElement('option');
                option.value = address.ip;
                option.textContent = `${address.ip} — ${iface.name} (${address.netmask})`;
                option.disabled = !iface.isup;
                serverBindSelect.appendChild(option);
            });
        });
    } catch (error) {
        console.error('Error loading network interfaces:', error);
    }

    const hasSavedAddress = Array.from(serverBindSelect.options)
        .some(option => option.value === savedAddress && !option.disabled);
    serverBindSelect.value = hasSavedAddress ? savedAddress : '0.0.0.0';
    state.serverBind = serverBindSelect.value;
}

function bindStateInput(elementId, stateKey) {
    const element = document.getElementById(elementId);
    state[stateKey] = element.value.trim();
    element.addEventListener('input', () => {
        state[stateKey] = element.value.trim();
    });
}

bindStateInput('target', 'ip');
bindStateInput('port', 'port');
bindStateInput('streams', 'streams');
bindStateInput('bandwidth', 'bandwidth');
bindStateInput('serverPort', 'serverPort');

serverBindSelect.addEventListener('change', () => {
    state.serverBind = serverBindSelect.value;
    storeValue('iperf3ServerBind', state.serverBind);
});

const protocolButtons = [document.getElementById('tcpBtn'), document.getElementById('udpBtn')];
protocolButtons.forEach(button => {
    button.addEventListener('click', () => {
        state.protocol = button.id === 'udpBtn' ? 'udp' : 'tcp';
        setActiveButton(button, protocolButtons);
        updateBandwidthVisibility();
    });
});

const modeButtons = [document.getElementById('uploadBtn'), document.getElementById('downloadBtn')];
modeButtons.forEach(button => {
    button.addEventListener('click', () => {
        state.mode = button.id === 'downloadBtn' ? 'download' : 'upload';
        setActiveButton(button, modeButtons);
    });
});

const unitButtons = Array.from(document.querySelectorAll('.unit-btn'));
const unitValues = { Kbits: 'Kbps', Mbits: 'Mbps', Gbits: 'Gbps' };
unitButtons.forEach(button => {
    button.addEventListener('click', () => {
        state.units = unitValues[button.id];
        setActiveButton(button, unitButtons);
        document.querySelector('.units').textContent = state.units;
    });
});

startServerBtn.addEventListener('click', async () => {
    try {
        await serverRequest('/start_iperf_server', {
            bind_address: state.serverBind,
            port: Number(state.serverPort)
        });
        await updateServerStatus();
    } catch (error) {
        alert('Error starting server: ' + error.message);
    }
});

stopServerBtn.addEventListener('click', async () => {
    try {
        await serverRequest('/stop_iperf_server', {});
        await updateServerStatus();
    } catch (error) {
        alert('Error stopping server: ' + error.message);
    }
});

restartServerBtn.addEventListener('click', async () => {
    try {
        await serverRequest('/stop_iperf_server', {});
        await new Promise(resolve => setTimeout(resolve, 300));
        await serverRequest('/start_iperf_server', {
            bind_address: state.serverBind,
            port: Number(state.serverPort)
        });
        await updateServerStatus();
    } catch (error) {
        alert('Error restarting server: ' + error.message);
        await updateServerStatus();
    }
});

window.addEventListener('DOMContentLoaded', () => {
    loadNetworkInterfaces().then(updateServerStatus);
    updateBandwidthVisibility();
    setInterval(updateServerStatus, 5000);
});
