function updateServerStatus() {
    fetch('/iperf_server_status')
        .then(response => response.json())
        .then(data => {
            const isRunning = data.running;
            
            // Update button states
            document.getElementById('startServerBtn').disabled = isRunning;
            document.getElementById('stopServerBtn').disabled = !isRunning;
            document.getElementById('restartServerBtn').disabled = !isRunning;
            
            // Update status indicator
            const dot = document.querySelector('.status-dot');
            const text = document.querySelector('.status-text');
            if (isRunning) {
                dot.classList.remove('status-stopped');
                dot.classList.add('status-running');
                text.textContent = 'iPerf3 Server: Running';
            } else {
                dot.classList.remove('status-running');
                dot.classList.add('status-stopped');
                text.textContent = 'iPerf3 Server: Stopped';
            }
        })
        .catch(error => {
            console.error('Error fetching server status:', error);
        });
}

// Server control button handlers
document.getElementById('startServerBtn').addEventListener('click', async () => {
    try {
        const response = await fetch('/start_iperf_server', { method: 'POST' });
        const data = await response.json();
        if (response.ok) {
            updateServerStatus();
        } else {
            alert(data.error || 'Failed to start server');
        }
    } catch (error) {
        alert('Error starting server: ' + error.message);
    }
});

document.getElementById('stopServerBtn').addEventListener('click', async () => {
    try {
        const response = await fetch('/stop_iperf_server', { method: 'POST' });
        const data = await response.json();
        if (response.ok) {
            updateServerStatus();
        } else {
            alert(data.error || 'Failed to stop server');
        }
    } catch (error) {
        alert('Error stopping server: ' + error.message);
    }
});

document.getElementById('restartServerBtn').addEventListener('click', async () => {
    try {
        await fetch('/stop_iperf_server', { method: 'POST' });
        await new Promise(r => setTimeout(r, 500));
        const response = await fetch('/start_iperf_server', { method: 'POST' });
        const data = await response.json();
        if (response.ok) {
            updateServerStatus();
        } else {
            alert(data.error || 'Failed to restart server');
        }
    } catch (error) {
        alert('Error restarting server: ' + error.message);
    }
});

// Initialize server status on page load
window.addEventListener('DOMContentLoaded', () => {
    updateServerStatus();
});