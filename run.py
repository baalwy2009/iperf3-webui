#!/usr/bin/env python3
import argparse
import os
import sys

try:
    from app import (
        app,
        iperf_executable,
        local_ipv4_addresses,
        start_iperf_server_process,
        stop_iperf_server_process,
    )
except ImportError as error:
    print(f"Missing Python dependency: {error}", file=sys.stderr)
    print("Install requirements with: python -m pip install -r requirements.txt", file=sys.stderr)
    raise SystemExit(1)


def parse_args():
    parser = argparse.ArgumentParser(
        description="Start the iPerf3-WebUI and its local iPerf3 server."
    )
    parser.add_argument(
        "--host",
        default=os.environ.get("WEB_HOST", "0.0.0.0"),
        help="Web interface bind address (default: 0.0.0.0).",
    )
    parser.add_argument(
        "--web-port",
        type=int,
        default=int(os.environ.get("WEB_PORT", "5000")),
        help="Web interface port (default: 5000).",
    )
    parser.add_argument(
        "--iperf-bind",
        default=os.environ.get("IPERF_BIND", "0.0.0.0"),
        help="iPerf3 listen address (default: 0.0.0.0).",
    )
    parser.add_argument(
        "--iperf-port",
        type=int,
        default=int(os.environ.get("IPERF_PORT", "5201")),
        help="iPerf3 server port (default: 5201).",
    )
    parser.add_argument(
        "--no-iperf-server",
        action="store_true",
        help="Start only the web interface; control iPerf3 from the browser.",
    )
    parser.add_argument(
        "--debug",
        action="store_true",
        help="Enable Flask debug mode without the reloader.",
    )
    return parser.parse_args()


def print_web_urls(host, port):
    if host in ("0.0.0.0", "::"):
        hosts = ["127.0.0.1"] + sorted(local_ipv4_addresses())
    else:
        hosts = [host]

    for address in hosts:
        display_host = f"[{address}]" if ":" in address else address
        print(f"Web UI: http://{display_host}:{port}")


def main():
    args = parse_args()
    if not 1 <= args.web_port <= 65535:
        print("Web port must be between 1 and 65535.", file=sys.stderr)
        return 2
    if not 1 <= args.iperf_port <= 65535:
        print("iPerf3 port must be between 1 and 65535.", file=sys.stderr)
        return 2

    print(f"iPerf3 executable: {iperf_executable()}")
    if not args.no_iperf_server:
        payload, status_code = start_iperf_server_process(
            args.iperf_bind,
            args.iperf_port,
        )
        if status_code != 200:
            print(f"Unable to start iPerf3: {payload.get('error', 'Unknown error')}", file=sys.stderr)
            return 1
        print(f"iPerf3 Server: Running on {args.iperf_bind}:{args.iperf_port}")
    else:
        print("iPerf3 Server: browser-controlled (not started by launcher)")

    print_web_urls(args.host, args.web_port)
    print("Press Ctrl+C to stop.")

    try:
        app.run(
            host=args.host,
            port=args.web_port,
            debug=args.debug,
            use_reloader=False,
        )
    except KeyboardInterrupt:
        pass
    finally:
        if not args.no_iperf_server:
            stop_iperf_server_process()
            print("iPerf3 Server: Stopped")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
