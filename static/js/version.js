fetch('/iperf_version')
    .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Error fetching version');
        return data;
    })
    .then(data => {
        document.getElementById('iperf_version').textContent = data.version;
    })
    .catch(error => {
        document.getElementById('iperf_version').textContent = error.message || 'Error fetching version';
    });
