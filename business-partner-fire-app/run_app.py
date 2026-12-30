#!/usr/bin/env python3
"""비즈니스파트너 (화재보험) PWA 로컬 실행 서버"""
import http.server
import os
import socketserver
import sys
import threading
import webbrowser

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
OPEN_BROWSER = '--no-browser' not in sys.argv
APP_DIR = os.path.dirname(os.path.abspath(__file__))


class PWAHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=APP_DIR, **kwargs)

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.webmanifest': 'application/manifest+json; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.html': 'text/html; charset=utf-8',
    }

    def end_headers(self):
        # Prevent stale caching during local development
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


def main():
    url = f'http://localhost:{PORT}'
    with ReusableTCPServer(('127.0.0.1', PORT), PWAHandler) as httpd:
        print(f'==================================================')
        print(f' 비즈니스파트너 (화재보험) PWA 앱 서버 실행 중')
        print(f' 접속 주소: {url}')
        print(f' 종료하려면 Ctrl+C 를 누르세요.')
        print(f'==================================================')
        if OPEN_BROWSER:
            threading.Timer(0.6, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print('\n서버를 종료합니다.')


if __name__ == '__main__':
    main()
