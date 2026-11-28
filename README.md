# iPerf3-WebUI

**iPerf3-WebUI** is a modern, lightweight, web-based frontend for iPerf3, built using Python 3 and Flask.  
Run network speed tests easily from **any device** — macOS, Linux, Windows, or even Android phones (via Termux).

---
## Updates on v1.4.0.1 
 - Performance fixes (cpu utilization reduced)
 
## ✨ Features

- 🌐 **Web-based GUI** — Works in any browser
- ⚡ **Lightweight & Fast** — Built with Flask
- 🔥 **Python 3 Only** — No legacy Python 2.7 code
- 📈 **Live Speedometer** — Real-time results visualization
- 🔄 **Upload/Download Modes** — Easy switching
- 🌍 **Cross-platform** — Works on desktops, laptops, and mobile
- 🛠 **Customizable** — Streams, units (Kbits/Mbits/Gbits), target IP, Logos, themes

---

## 📸 Screenshots
<p align="left">
  <img src="https://raw.githubusercontent.com/baalwy/iperf3-webui/main/images/ipg1.PNG" alt="iPerf3 UI Screenshot 1" height="300" style="margin-right: 10px;"/>
  <img src="https://raw.githubusercontent.com/baalwy/iperf3-webui/main/images/ipg2.PNG" alt="iPerf3 UI Screenshot 2" height="300"/>
</p>

---

## 🚀 Getting Started

### 🔧 Option 1: Run Locally

#### 1. Clone the repository

```bash
git clone https://github.com/baalwy/iperf3-webui.git
cd iperf3-webui
```

#### 2. Install requirements

```bash
pip install -r requirements.txt
```

#### 3. Start everything with one command

Linux or macOS:

```bash
python3 run.py
```

Windows PowerShell or CMD:

```powershell
python run.py
```

On Windows you can also double-click `start_webserver.bat`.

This starts the Flask web interface on `0.0.0.0:5000` and the local iPerf3 server on `0.0.0.0:5201`. Use the browser to start, stop, restart, configure, and test the iPerf3 server.

By default, the app will be available at:  
👉 http://localhost:5000

To choose different addresses or ports:

```bash
python3 run.py --host 0.0.0.0 --web-port 5000 --iperf-bind 192.168.10.203 --iperf-port 5201
```

To start only the web interface and control iPerf3 entirely from the browser:

```bash
python3 run.py --no-iperf-server
```

`python3 app.py` remains available as a web-only startup command.

---

### 🐳 Option 2: Run as Docker Container (or Podman)

#### 1. Option A: Build and run the Docker image

```bash
docker build -f Containerfile -t iperf3-webui:v1.4.0.1 
docker run -it -p 5000:5000 -p 5201:5201 -v ./env.yaml:/app/env.yaml iperf3-webui:v1.4.0.1

```
#### 2. Option B: Pull pre-built image from GitHub Container Registry

```bash
docker pull ghcr.io/baalwy/iperf3-webui:v1.4.0.1
```
📦 This pulls the latest pre-built image from:
https://github.com/baalwy/iperf3-webui/pkgs/container/iperf3-webui

🎨 Customize the Theme Using env.yaml
If you want to apply custom themes or settings, mount the env.yaml file into the container:
```bash
docker run -it -p 5000:5000 -p 5201:5201 -v ./env.yaml:/app/env.yaml ghcr.io/baalwy/iperf3-webui:v1.4.0.1
```

Now access the Web UI at 👉 http://localhost:5000 from your browser.

---

## ⚙️ Requirements

- Python 3.8+
- Flask, PyYAML, requests, and psutil
- iPerf3 installed on the host, or the bundled `iperf3.exe` on Windows

> On Linux, install iPerf3 via:  
> ```bash
> sudo apt install iperf3
> ```

---

## 👋 Usage

- Enter the **Target IP Address** you want to test against.
- Choose between **TCP** or **UDP**.
- Select **Upload** or **Download** mode.
- Set **streams** and **units** if needed.
- Click **Run iPerf3** and watch live results!

### Multiple network interfaces and subnets

The local iPerf3 server no longer depends on a hard-coded IP address. In **iperf3 Server Control**, choose one of these options:

- **All IPv4 interfaces (`0.0.0.0`)** to accept connections on every local IPv4 interface.
- A specific interface address, such as `192.168.10.203` or `192.168.105.203`.
- Change **Server Port** if port `5201` is already in use.

A client on another subnet, for example `192.168.105.0/24`, can connect only when:

1. The computer has a reachable IP address in that subnet, or a router provides a route between the subnets.
2. Windows Firewall or the network firewall allows inbound TCP traffic on the selected iPerf3 port. Allow UDP too when running UDP tests.
3. The client uses the server IP address that is reachable from its subnet.

Binding to `0.0.0.0` does not create routing between subnets. The iPerf3 client still runs on the computer hosting Flask; a phone browser is only a remote control for that computer.

### OpenWrt clients and `Network unreachable`

Install iPerf3 on OpenWrt:

```sh
opkg update
opkg install iperf3
```

`iperf3: error - ... Network unreachable` means the OpenWrt device has **no route** to `192.168.10.203`. It does not mean that iPerf3 stopped or that port `5201` is blocked. A stopped server or firewall problem normally causes a timeout or connection refusal instead.

Check the OpenWrt addresses and routes:

```sh
ip addr show
ip route
ping -c 3 192.168.10.203
```

Use one of these topologies:

- Connect the OpenWrt device to a network where `192.168.10.203` is directly reachable.
- Add a second interface/address to the server in the OpenWrt subnet, then target that address.
- Route both subnets through a router. The server also needs a return route to the OpenWrt subnet.

If `192.168.105.1` is a gateway that can route to `192.168.10.0/24`, a temporary client-side route can be added with:

```sh
ip route add 192.168.10.0/24 via 192.168.105.1
```

Replace the gateway with the real routed gateway. An access point running only as a Layer-2 bridge does not provide this route. After routing works, allow TCP port `5201` and, for UDP tests, UDP port `5201`.

---

## 🎨 Theme Customization with env.yaml
Easily change your app’s look by editing env.yaml—no code required.

### ⚡ How to Customize
> Open env.yaml.

- Update values under logos and theme: for your colors, speedometer gradients, and logos.
- Save and reload the browser tab.

---

## 🧐 Why This Project?

Despite iPerf3 being one of the most popular and trusted speed testing tools, there are no proper, modern GUIs available today.
Most existing options are outdated, heavy, or tied to desktop platforms like Windows or Linux-only environments.

iPerf3-WebUI changes that — delivering a fast, lightweight, and fully web-based solution that runs anywhere Python 3 can: macOS, Linux, Windows, and even mobile (Termux on Android).

No messy installations, no clunky interfaces — just pure, streamlined performance testing from any device.

---

## ⚙️ What is iPerf3-WebUI?
iPerf3-WebUI is a parser and wrapper around the official iperf3 client.
It runs iperf3 as a background process, captures its command-line output in real time, and parses the results to present them in a modern, easy-to-use web interface.

Think of it as a lightweight bridge — combining the raw power of iperf3 with a clean, accessible UI for anyone to run network performance tests without touching the terminal.

No changes to iperf3 itself — just smarter, friendlier access to its results.

---

## 📄 License

This project is licensed under the **MIT License** with attribution.  
Feel free to use, modify, and distribute, but please give proper credit to the original author(s).

For more details, see the [LICENSE](LICENSE) file.

---

## Credits

Developed with ☕ and ❤️ by [baalwy](https://github.com/baalwy)

---

## 🔥 Bonus

If you like this project, consider giving it a ⭐️ on GitHub!

---

## 🚀 Feature Requests & Pull Requests
Have an idea to make iPerf3-WebUI even better?
Found a bug or missing feature?

Feel free to open an Issue for feature requests, bug reports, or suggestions.

Pull Requests (PRs) are very welcome!
If you fix a bug, improve the UI, or add new functionality, submit a PR to dev branch — let's build it together!

When contributing, please make sure your code is clean, readable, and tested.
Together, we can make the best modern UI for iPerf3!

---

#

