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

detailsToggle.addEventListener('change', renderOutput);

function showFinalStats() {
    const average = state.bandwidthCount > 0
        ? (state.bandwidthSum / state.bandwidthCount).toFixed(2)
        : '0.00';
    avgEl.textContent = `${average} ${state.units}`;
    maxEl.textContent = `${state.maxBandwidth.toFixed(2)} ${state.units}`;
}

function finishTest(status = 'Complete') {
    if (activeEventSource) {
        activeEventSource.close();
        activeEventSource = null;
    }
    statusEl.textContent = status;
    runBtn.disabled = false;
    state.speedtest_state = 'READY';
    showFinalStats();
}

runBtn.addEventListener('click', async () => {
    if (activeEventSource) activeEventSource.close();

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
    outputLines = ['Running iPerf3...', `Parallel streams: ${streams}`];
    renderOutput();
    statusEl.textContent = 'Running';
    unitsEl.textContent = units;
    state.resetStats();
    state.speedtest_state = 'RUNNING';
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

            updateGauge(bandwidthValue);
            state.bandwidthSum += bandwidthValue;
            state.bandwidthCount += 1;
            if (bandwidthValue > state.maxBandwidth) {
                state.maxBandwidth = bandwidthValue;
            }
            statusEl.textContent = 'Running';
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
