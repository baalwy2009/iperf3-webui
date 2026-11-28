import state from './state.js';

const csvUrl = "/proxy/iperf3-csv";
let csvData = [];

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (char === '"') {
      if (inQuotes && text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(field.trim());
      field = "";
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some(cell => cell !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  row.push(field.trim());
  if (row.some(cell => cell !== "")) rows.push(row);
  return rows;
}

async function fetchAndParseCSV(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Unable to fetch the public iPerf3 server list.");
  const rows = parseCSV(await response.text());
  if (rows.length < 2) throw new Error("The public iPerf3 server list is empty.");
  return rows;
}

function showPopup() {
  document.getElementById("overlay").style.display = "block";
  document.getElementById("popup").style.display = "block";
}

function hidePopup() {
  document.getElementById("overlay").style.display = "none";
  document.getElementById("popup").style.display = "none";
}

function firstPort(portValue) {
  const match = String(portValue).match(/^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/);
  return match ? match[1] : "5201";
}

function renderSelectedServer(headers, row) {
  const selectedDiv = document.getElementById("selectedServer");
  const wrapper = document.createElement("div");
  wrapper.className = "bubble-wrap";

  headers.forEach((header, index) => {
    if (header === "IP/HOST") return;

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.appendChild(document.createTextNode(`${header} : `));

    const value = row[index] || "";
    if (header === "COUNTRY" && /^[a-z]{2}$/i.test(value)) {
      const flag = document.createElement("img");
      flag.src = `https://flagcdn.com/w40/${value.toLowerCase()}.png`;
      flag.alt = `${value} flag`;
      flag.style.verticalAlign = "middle";
      flag.style.height = "16px";
      bubble.appendChild(flag);
    } else {
      bubble.appendChild(document.createTextNode(value));
    }

    wrapper.appendChild(bubble);
    wrapper.appendChild(document.createElement("br"));
  });

  selectedDiv.replaceChildren(wrapper);
  selectedDiv.style.display = "block";
}

function populateTable(data) {
  const thead = document.querySelector("#csvTable thead");
  const tbody = document.querySelector("#csvTable tbody");
  thead.replaceChildren();
  tbody.replaceChildren();

  const headers = data[0];
  const rows = data.slice(1);

  const headerRow = document.createElement("tr");
  headers.forEach(header => {
    const th = document.createElement("th");
    th.textContent = header;
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);

  rows.forEach(row => {
    const tr = document.createElement("tr");
    row.forEach(cell => {
      const td = document.createElement("td");
      td.textContent = cell;
      tr.appendChild(td);
    });

    tr.addEventListener("click", () => {
      const selected = {};
      headers.forEach((header, index) => {
        selected[header] = row[index] || "";
      });

      state.ip = selected["IP/HOST"];
      state.port = firstPort(selected["PORT"]);
      document.getElementById("target").value = state.ip;
      document.getElementById("port").value = state.port;
      renderSelectedServer(headers, row);
      hidePopup();
    });

    tbody.appendChild(tr);
  });
}

function filterTable(query) {
  const rows = document.querySelectorAll("#csvTable tbody tr");
  const normalizedQuery = query.toLowerCase();
  rows.forEach(row => {
    row.style.display = row.textContent.toLowerCase().includes(normalizedQuery) ? "" : "none";
  });
}

function initializeCSVPicker() {
  const openBtn = document.getElementById("openPopupBtn");
  const searchInput = document.getElementById("searchInput");
  const overlay = document.getElementById("overlay");

  if (!openBtn || !searchInput || !overlay) {
    console.warn("CSV Picker: Required elements are missing in HTML.");
    return;
  }

  openBtn.addEventListener("click", async () => {
    openBtn.disabled = true;
    try {
      if (csvData.length === 0) csvData = await fetchAndParseCSV(csvUrl);
      populateTable(csvData);
      searchInput.value = "";
      filterTable("");
      showPopup();
    } catch (error) {
      alert(error.message);
    } finally {
      openBtn.disabled = false;
    }
  });

  searchInput.addEventListener("input", event => filterTable(event.target.value));
  overlay.addEventListener("click", hidePopup);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") hidePopup();
  });
}

export { initializeCSVPicker };
