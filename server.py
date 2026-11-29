#!/usr/bin/env python3
"""Tiny local web server for Dial It In.

Run:  python3 server.py        (then open http://localhost:8765)

Uses only the Python standard library. It serves the app's files with
no-cache headers so edits show up on reload. Microphone and tab-audio
capture need a "secure context"; browsers treat http://localhost as secure,
so this works without HTTPS on your own computer.
"""
import http.server
import os
import socketserver
import sys

PORT = int(os.environ.get("PORT", sys.argv[1] if len(sys.argv) > 1 else 8765))
ROOT = os.path.dirname(os.path.abspath(__file__))


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".json": "application/json",
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("Permissions-Policy", "microphone=(self), display-capture=(self)")
        super().end_headers()

    def log_message(self, fmt, *args):  # quieter logs
        sys.stderr.write("[dial-in] " + (fmt % args) + "\n")


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")  # HOST=0.0.0.0 to reach it from a phone on your Wi-Fi
    with Server((host, PORT), Handler) as httpd:
        print(f"Dial It In running at http://localhost:{PORT}  (Ctrl+C to stop)")
        httpd.serve_forever()
