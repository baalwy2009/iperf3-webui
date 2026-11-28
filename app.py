import ipaddress
import os
import re
import shutil
import socket
import subprocess
import threading
import time
from pathlib import Path

import psutil
import requests
import yaml
from flask import Flask, Response, jsonify, render_template, request

app = Flask(__name__)
BASE_DIR = Path(__file__).resolve().parent
CONFIG_PATH = BASE_DIR / "env.yaml"

bandwidth_pattern = r"(\d+\.\d+|\d+)\s*(K|M|G)bits/sec"
unit_factors = {
    "Kbps": 1_000,
    "Mbps": 1_000_000,
    "Gbps": 1_000_000_000,
}
unit_aliases = {
    "Kbits": "Kbps",
    "Mbits": "Mbps",
    "Gbits": "Gbps",
}

output_lines = []
streams = 0
selected_unit = "Mbps"

iperf_process = None
iperf_server_bind = "0.0.0.0"
iperf_server_port = 5201
iperf_server_lock = threading.Lock()
iperf_server_output_lines = []
iperf_server_output_lock = threading.Lock()
iperf_server_output_sequence = 0
iperf_server_streams = 0

test_process = None
test_done = threading.Event()
test_done.set()
test_lock = threading.Lock()


def load_config():
    with CONFIG_PATH.open(encoding="utf-8") as config_file:
        return yaml.safe_load(config_file) or {}


def process_options():
    if os.name == "nt":
        return {"creationflags": getattr(subprocess, "CREATE_NO_WINDOW", 0)}
    return {}


def iperf_executable():
    local_name = "iperf3.exe" if os.name == "nt" else "iperf3"
    local_path = BASE_DIR / local_name
    if local_path.is_file():
        return str(local_path)
    return shutil.which("iperf3") or "iperf3"


def convert_bandwidth(value, target_unit="Gbps"):
    """Convert an iPerf3 bandwidth string to Kbps, Mbps, or Gbps."""
    match = re.match(r"(\d+\.?\d*)\s*(K|M|G)bits/sec", value.strip())
    if not match:
        return 0.0

    number, unit = match.groups()
    source_unit = unit + "bps"
    if source_unit not in unit_factors or target_unit not in unit_factors:
        return 0.0

    value_in_bits = float(number) * unit_factors[source_unit]
    return float(value_in_bits / unit_factors[target_unit])


def local_ipv4_addresses():
    addresses = set()
    try:
        for addr_list in psutil.net_if_addrs().values():
            for addr in addr_list:
                if addr.family == socket.AF_INET:
                    addresses.add(addr.address)
    except OSError:
        pass
    return addresses


@app.route("/")
def index():
    config = load_config()
    return render_template(
        "index.html",
        default_target=config.get("default_target", ""),
        default_port=config.get("default_port", 5201),
        logos=config.get("logos", []),
        theme=config.get("theme", {}) or {},
    )


@app.route("/test")
def test():
    return jsonify({
        "status": "ok",
        "service": "iperf3-webui",
        "hostname": socket.gethostname(),
        "routes": sorted(rule.rule for rule in app.url_map.iter_rules()),
    })


@app.route("/proxy/iperf3-csv")
def proxy_csv():
    url = "https://export.iperf3serverlist.net/listed_iperf3_servers.csv"
    try:
        response = requests.get(url, timeout=15)
        response.raise_for_status()
    except requests.RequestException as error:
        return jsonify({"error": "Unable to fetch the public iPerf3 server list."}), 502

    return Response(response.content, content_type="text/csv; charset=utf-8")


@app.route("/run_iperf", methods=["POST"])
def run_iperf():
    global output_lines, streams, selected_unit, test_process

    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Invalid input: No JSON provided."}), 400

    protocol = data.get("protocol")
    mode = data.get("mode")
    target = str(data.get("target", "")).strip()
    bandwidth = str(data.get("bandwidth", "0")).strip()

    try:
        stream_count = int(data.get("streams", 1))
        port = int(data.get("port", 5201))
    except (TypeError, ValueError):
        return jsonify({"error": "Streams and port must be integers."}), 400

    if not target:
        return jsonify({"error": "Target is required."}), 400
    if protocol not in ["tcp", "udp"]:
        return jsonify({"error": 'Invalid protocol. Must be "tcp" or "udp".'}), 400
    if mode not in ["upload", "download"]:
        return jsonify({"error": 'Invalid mode. Must be "upload" or "download".'}), 400
    if not 1 <= stream_count <= 128:
        return jsonify({"error": "Streams must be between 1 and 128."}), 400
    if not 1 <= port <= 65535:
        return jsonify({"error": "Port must be between 1 and 65535."}), 400

    requested_unit = str(data.get("units", "Mbps"))
    selected_unit = unit_aliases.get(requested_unit, requested_unit)
    if selected_unit not in unit_factors:
        return jsonify({"error": "Invalid unit."}), 400

    if protocol == "udp" and bandwidth != "0":
        if not re.fullmatch(r"\d+(?:\.\d+)?[KMG]", bandwidth, re.IGNORECASE):
            return jsonify({"error": "UDP bandwidth must look like 10M, 100M, or 1G."}), 400

    cmd = [iperf_executable(), "-c", target, "-p", str(port), "-P", str(stream_count)]
    if protocol == "udp":
        cmd.extend(["-u", "-b", bandwidth, "-t", "10"])
    if mode == "download":
        cmd.append("-R")

    with test_lock:
        if test_process and test_process.poll() is None:
            return jsonify({"error": "An iPerf3 test is already running."}), 409

        output_lines.clear()
        streams = stream_count

        try:
            process = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
                **process_options(),
            )
        except OSError as error:
            return jsonify({"error": f"Unable to start iPerf3: {error}"}), 500

        test_process = process
        test_done.clear()
        threading.Thread(
            target=read_iperf_output,
            args=(process,),
            daemon=True,
        ).start()

    return jsonify({"status": "iperf3 started"}), 200


def read_iperf_output(process):
    global test_process
    try:
        for output in iter(process.stdout.readline, ""):
            if output:
                for line in output.replace("\r", "\n").splitlines():
                    output_lines.append(line.strip())
        process.wait()
    except Exception as error:
        output_lines.append(f"iperf3 error: {error}")
    finally:
        if process.stdout:
            process.stdout.close()
        with test_lock:
            if test_process is process:
                test_process = None
        test_done.set()


def append_iperf_server_output(line):
    global iperf_server_output_sequence, iperf_server_streams

    line = line.strip()
    if not line:
        return

    bandwidth_match = re.search(bandwidth_pattern, line)
    with iperf_server_output_lock:
        if "Server listening on" in line:
            iperf_server_streams = 0
        elif "Accepted connection from" in line:
            iperf_server_streams += 1

        iperf_server_output_sequence += 1
        emit_bandwidth = bool(
            bandwidth_match
            and (
                iperf_server_streams <= 1
                or line.lstrip().startswith("[SUM]")
            )
        )
        iperf_server_output_lines.append((
            iperf_server_output_sequence,
            line,
            emit_bandwidth,
        ))
        if len(iperf_server_output_lines) > 2000:
            del iperf_server_output_lines[:-2000]


def read_iperf_server_output(process):
    try:
        for output in iter(process.stdout.readline, ""):
            if output:
                for line in output.replace("\r", "\n").splitlines():
                    append_iperf_server_output(line)
        process.wait()
    except Exception as error:
        append_iperf_server_output(f"iperf3 server error: {error}")
    finally:
        if process.stdout:
            process.stdout.close()


def start_iperf_server_process(bind_address, port):
    global iperf_process, iperf_server_bind, iperf_server_port, iperf_server_streams

    bind_address = str(bind_address).strip()
    try:
        port = int(port)
    except (TypeError, ValueError):
        return {"error": "Server port must be an integer."}, 400

    if not 1 <= port <= 65535:
        return {"error": "Server port must be between 1 and 65535."}, 400

    try:
        parsed_address = ipaddress.ip_address(bind_address)
    except ValueError:
        return {"error": "Bind address must be a valid IPv4 address."}, 400

    if parsed_address.version != 4:
        return {"error": "Only IPv4 bind addresses are supported."}, 400

    bind_address = str(parsed_address)
    if bind_address != "0.0.0.0" and bind_address not in local_ipv4_addresses():
        return {
            "error": f"{bind_address} is not assigned to a network interface on this computer.",
            "available_addresses": sorted(local_ipv4_addresses()),
        }, 400

    with iperf_server_lock:
        if iperf_process and iperf_process.poll() is None:
            return {
                "error": "Server already running.",
                "running": True,
                "bind_address": iperf_server_bind,
                "port": iperf_server_port,
            }, 409

        cmd = [iperf_executable(), "-s", "-B", bind_address, "-p", str(port)]
        try:
            process = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
                **process_options(),
            )
        except OSError as error:
            return {"error": f"Unable to start iPerf3 server: {error}"}, 500

        try:
            process.wait(timeout=0.5)
        except subprocess.TimeoutExpired:
            pass
        else:
            return {
                "error": "iPerf3 server failed to start. Check the bind address, port, and firewall.",
                "bind_address": bind_address,
                "port": port,
            }, 500

        iperf_process = process
        iperf_server_bind = bind_address
        iperf_server_port = port
        with iperf_server_output_lock:
            iperf_server_output_lines.clear()
            iperf_server_streams = 0
        threading.Thread(
            target=read_iperf_server_output,
            args=(process,),
            daemon=True,
        ).start()

    return {
        "status": "iperf3 server started",
        "running": True,
        "bind_address": bind_address,
        "port": port,
    }, 200


@app.route("/start_iperf_server", methods=["POST"])
def start_iperf_server():
    data = request.get_json(silent=True) or {}
    payload, status_code = start_iperf_server_process(
        data.get("bind_address", "0.0.0.0"),
        data.get("port", 5201),
    )
    return jsonify(payload), status_code


def stop_iperf_server_process():
    global iperf_process

    with iperf_server_lock:
        if not iperf_process or iperf_process.poll() is not None:
            iperf_process = None
            return {
                "status": "iperf3 server already stopped",
                "running": False,
            }, 200

        try:
            iperf_process.terminate()
            iperf_process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            iperf_process.kill()
            iperf_process.wait()
        except OSError:
            pass
        finally:
            iperf_process = None

    return {"status": "iperf3 server stopped", "running": False}, 200


@app.route("/stop_iperf_server", methods=["POST"])
def stop_iperf_server():
    payload, status_code = stop_iperf_server_process()
    return jsonify(payload), status_code


@app.route("/iperf_server_status", methods=["GET"])
def iperf_server_status():
    global iperf_process

    with iperf_server_lock:
        running = bool(iperf_process and iperf_process.poll() is None)
        if iperf_process and not running:
            iperf_process = None
        return jsonify({
            "running": running,
            "bind_address": iperf_server_bind,
            "port": iperf_server_port,
            "executable": iperf_executable(),
        })


@app.route("/stream_iperf_server", methods=["GET"])
def stream_iperf_server():
    requested_unit = request.args.get("units", selected_unit)
    target_unit = unit_aliases.get(requested_unit, requested_unit)
    if target_unit not in unit_factors:
        target_unit = "Mbps"

    with iperf_server_output_lock:
        output_cursor = (
            iperf_server_output_sequence
            if request.args.get("reset") == "1"
            else 0
        )

    def generate_output():
        nonlocal output_cursor
        yield ": connected\n\n"

        while True:
            with iperf_server_output_lock:
                next_output = next((
                    entry
                    for entry in iperf_server_output_lines
                    if entry[0] > output_cursor
                ), None)
                if next_output is not None:
                    output_cursor = next_output[0]

            if next_output is not None:
                _, output_line, emit_bandwidth = next_output
                if emit_bandwidth:
                    bandwidth_match = re.search(bandwidth_pattern, output_line)
                    value = convert_bandwidth(bandwidth_match.group(0), target_unit)
                    yield f"data: {value}\n\n"
                yield f"event: line\ndata: {output_line}\n\n"
                continue

            with iperf_server_lock:
                running = bool(iperf_process and iperf_process.poll() is None)
            if not running:
                yield "data: -1\n\n"
                break
            time.sleep(0.1)

    return Response(
        generate_output(),
        content_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.route("/network_interfaces", methods=["GET"])
def network_interfaces():
    interfaces = []
    addrs = psutil.net_if_addrs()
    stats = psutil.net_if_stats()

    for iface, addr_list in addrs.items():
        iface_info = {"name": iface, "ips": [], "isup": False}
        if iface in stats:
            iface_info["isup"] = stats[iface].isup
        for addr in addr_list:
            if addr.family == socket.AF_INET:
                iface_info["ips"].append({
                    "ip": addr.address,
                    "netmask": addr.netmask,
                })
        if iface_info["ips"]:
            interfaces.append(iface_info)

    return jsonify({"interfaces": interfaces})


@app.route("/stream_iperf", methods=["GET"])
def stream_iperf():
    def generate_output():
        while True:
            if output_lines:
                output_line = output_lines.pop(0)
                bandwidth_match = re.search(bandwidth_pattern, output_line)
                if bandwidth_match:
                    if streams == 1 or output_line.lstrip().startswith("[SUM]"):
                        value = convert_bandwidth(bandwidth_match.group(0), selected_unit)
                        yield f"data: {value}\n\n"
                yield f"event: line\ndata: {output_line}\n\n"
                continue

            if test_done.is_set():
                break
            time.sleep(0.1)

        yield "data: -1\n\n"

    return Response(
        generate_output(),
        content_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.route("/iperf_version", methods=["GET"])
def iperf_version():
    try:
        result = subprocess.run(
            [iperf_executable(), "-v"],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            timeout=5,
            **process_options(),
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        return jsonify({"error": f"Unable to read iPerf3 version: {error}"}), 500

    output = (result.stdout or result.stderr).strip()
    first_line = output.splitlines()[0] if output else ""
    if not first_line:
        return jsonify({"error": "iPerf3 returned no version information."}), 500

    return jsonify({
        "version": f"{first_line} client running on: {socket.gethostname()}"
    }), 200


if __name__ == "__main__":
    debug_mode = os.environ.get("FLASK_DEBUG", "false").lower() in ["true", "1", "t"]
    app.run(host="0.0.0.0", port=5000, debug=debug_mode)
