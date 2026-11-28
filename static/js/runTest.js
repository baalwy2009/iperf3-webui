import state from './state.js';
import { initGauge, updateGauge } from './gauge.js';

const runBtn = document.getElementById('runBtn');
const resultEl = document.getElementById('result');
const statusEl = document.querySelector('.status');
const avgEl = document.querySelector('.avg_speed');
const maxEl = document.querySelector('.max_speed');
const unitsEl = document.querySelector('.units');
const detailsToggle = document.getElementById('detailsToggle');
let activeEventSource = null;
let serverEventSource = null;
let serverRunning = false;
let localTestActive = false;
let serverTestStarted = false;
let serverMonitorHasOutput = false;
let outputLines = ['Waiting for input...'];
let activeStreamCount = 1;

function renderOutput() {
    const compact = activeStreamCount > 1 && !detailsToggle.checked;
    const visibleLines = compact
        ? outputLines.filter(line => !/^\[\s*\d+\s*\]/.test(line))
        : outputLines;
    resultEl.textContent = `${visibleLines.join('\n')}\n`;
    resultEl.scrollTop = resultEl.scrollHeight;
}

function appendOutputLine(line) {
    outputLines.push(line);
    renderOutput();
}

function recordBandwidth(value) {
    updateGauge(value);
    state.bandwidthSum += value;
    state.bandwidthCount += 1;
    if (value > state.maxBandwidth) {
        state.maxBandwidth = value;
    }
    statusEl.textContent = 'Running';
}

function stopServerMonitor() {
    if (serverEventSource) {
        serverEventSource.close();
        serverEventSource = null;
    }
}

function startServerMonitor() {
    if (serverEventSource || localTestActive || !serverRunning) return;

    serverTestStarted = false;
    serverMonitorHasOutput = false;
    activeStreamCount = 1;
    serverEventSource = new EventSource(
        `/stream_iperf_server?reset=1&units=${encodeURIComponent(state.units)}`
    );

    serverEventSource.onmessage = (event) => {
        const bandwidthValue = Number(event.data);
        if (event.data === '-1' || bandwidthValue < 0) {
            stopServerMonitor();
            return;
        }
        if (Number.isFinite(bandwidthValue) && event.data.trim() !== '') {
            recordBandwidth(bandwidthValue);
        }
    };

    serverEventSource.addEventListener('line', (event) => {
        const line = event.data;
        if (/Accepted connection from/i.test(line) && !serverTestStarted) {
            outputLines = [];
            activeStreamCount = 1;
            state.resetStats();
            initGauge();
            serverTestStarted = true;
            serverMonitorHasOutput = true;
            state.speedtest_state = 'RUNNING';
            runBtn.disabled = true;
            statusEl.textContent = 'Running';
        } else if (!serverMonitorHasOutput) {
            outputLines = [];
            serverMonitorHasOutput = true;
        }

        if (/^\[SUM\]/.test(line)) {
            activeStreamCount = Math.max(activeStreamCount, 2);
        }
        appendOutputLine(line);

        if (/server is busy/i.test(line)) {
            statusEl.textContent = 'Server is Busy';
        } else if (/\breceiver\b/i.test(line)) {
            statusEl.textContent = 'Complete';
            state.speedtest_state = 'READY';
            runBtn.disabled = false;
            showFinalStats();
        } else if (/Server listening on/i.test(line) && serverTestStarted) {
            serverTestStarted = false;
        } else if (/error|unable|failed|refused|not found/i.test(line)) {
            statusEl.textContent = 'Error';
        }
    });

    serverEventSource.onerror = stopServerMonitor;
}

window.addEventListener('iperf-server-status', (event) => {
    serverRunning = Boolean(event.detail.running);
    if (serverRunning && !localTestActive) {
        startServerMonitor();
    } else {
        stopServerMonitor();
        if (!serverRunning && !localTestActive && state.speedtest_state === 'RUNNING') {
            state.speedtest_state = 'READY';
            runBtn.disabled = false;
            statusEl.textContent = 'Server Stopped';
            showFinalStats();
        }
    }
});

detailsToggle.addEventListener('change', renderOutput);

function showFinalStats() {
    const average = state.bandwidthCount > 0
        ? (state.bandwidthSum / state.bandwidthCount).toFixed(2)
        : '0.00';
    avgEl.textContent = `${average} ${state.units}`;
    maxEl.textContent = `${state.maxBandwidth.toFixed(2)} ${state.units}`;
}

function finishTest(status = 'Complete') {
    localTestActive = false;
    if (activeEventSource) {
        activeEventSource.close();
        activeEventSource = null;
    }
    statusEl.textContent = status;
    runBtn.disabled = false;
    state.speedtest_state = 'READY';
    showFinalStats();
    if (serverRunning) startServerMonitor();
}

runBtn.addEventListener('click', async () => {
    if (activeEventSource) activeEventSource.close();
    stopServerMonitor();

    const target = state.ip.trim();
    const port = Number(state.port);
    const streams = Number(state.streams);
    const bandwidth = state.bandwidth.trim() || '0';
    const protocol = state.protocol;
    const mode = state.mode;
    const units = state.units;

    if (!target) {
        outputLines = ['Target IP is required.'];
        renderOutput();
        return;
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        outputLines = ['Port must be between 1 and 65535.'];
        renderOutput();
        return;
    }
    if (!Number.isInteger(streams) || streams < 1 || streams > 128) {
        outputLines = ['Parallel streams must be between 1 and 128.'];
        renderOutput();
        return;
    }

    activeStreamCount = streams;
    outputLines = [];
    if (streams > 1) outputLines.push(`Parallel streams: ${streams}`);
    renderOutput();
    statusEl.textContent = 'Running';
    unitsEl.textContent = units;
    state.resetStats();
    state.speedtest_state = 'RUNNING';
    localTestActive = true;
    runBtn.disabled = true;
    initGauge();

    try {
        const response = await fetch('/run_iperf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ protocol, mode, streams, target, bandwidth, port, units })
        });

        const responseText = await response.text();
        let responseData = {};
        if (responseText) responseData = JSON.parse(responseText);

        if (!response.ok) {
            throw new Error(responseData.error || `Error starting iPerf3 (HTTP ${response.status}).`);
        }

        activeEventSource = new EventSource('/stream_iperf');

        activeEventSource.onmessage = (event) => {
            const bandwidthValue = Number(event.data);
            if (event.data === '-1' || bandwidthValue < 0) {
                finishTest();
                return;
            }

            if (!Number.isFinite(bandwidthValue) || event.data.trim() === '') {
                appendOutputLine(event.data);
                return;
            }

            recordBandwidth(bandwidthValue);
        };

        activeEventSource.addEventListener('line', (event) => {
            appendOutputLine(event.data);
            if (/server is busy/i.test(event.data)) {
                statusEl.textContent = 'Server is Busy';
            } else if (/iperf Done/i.test(event.data)) {
                statusEl.textContent = 'Complete';
            } else if (/error|unable|failed|refused|not found/i.test(event.data)) {
                statusEl.textContent = 'Error';
            }
        });

        activeEventSource.onerror = () => {
            finishTest('Error');
            appendOutputLine('Error occurred while streaming the output.');
        };
    } catch (error) {
        console.error('iPerf3 error:', error);
        finishTest('Error');
        outputLines = [error.message];
        renderOutput();
    }
});

renderOutput();
