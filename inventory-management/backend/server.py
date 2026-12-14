from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote
import json
import traceback

from store import Inventory

HOST = '127.0.0.1'
PORT = 8080


class Handler(BaseHTTPRequestHandler):

    inventory = Inventory(Path(__file__).parent / 'data')

    def respond(self, status, data):

        payload = json.dumps(data).encode('utf-8')

        self.send_response(status)

        self.send_header(
            'Content-Type',
            'application/json; charset=utf-8'
        )

        self.send_header(
            'Content-Length',
            str(len(payload))
        )

        self.end_headers()
        self.wfile.write(payload)

    def handle_api(self):

        try:

            path = urlsplit(self.path).path

            print(f'Request: {self.command} {path}')

            if path == '/api/health':

                return self.respond(200, {
                    'status': 'running',
                    'service': 'StockDesk Inventory API'
                })

            if not path.startswith('/api/'):

                return self.respond(404, {
                    'error': 'Endpoint not found',
                    'path': path
                })

            route = [
                unquote(x)
                for x in path[5:].strip('/').split('/')
            ]

            print(f'Route: {route}')

            body = None

            if self.command in ('POST', 'PUT'):

                size = int(
                    self.headers.get('Content-Length', '0')
                )

                if not 0 < size <= 1000000:
                    raise ValueError('Invalid request size')

                body = json.loads(
                    self.rfile.read(size)
                )

                if not isinstance(body, dict):
                    raise ValueError('Expected JSON object')

            status, result = self.inventory.execute(
                self.command,
                route,
                body
            )

            self.respond(status, result)

        except ValueError as e:

            self.respond(400, {
                'error': str(e)
            })

        except KeyError as e:

            self.respond(404, {
                'error': str(e.args[0]),
                'path': self.path
            })

        except Exception:

            traceback.print_exc()

            self.respond(500, {
                'error': 'Internal server error'
            })

    do_GET = handle_api
    do_POST = handle_api
    do_PUT = handle_api
    do_DELETE = handle_api


if __name__ == '__main__':

    server = ThreadingHTTPServer(
        (HOST, PORT),
        Handler
    )

    print('=' * 50)
    print('StockDesk Inventory Management System')
    print(f'Backend running at http://{HOST}:{PORT}')
    print(f'Health check: http://{HOST}:{PORT}/api/health')
    print('=' * 50)

    try:

        server.serve_forever()

    except KeyboardInterrupt:

        print('\nServer stopped.')

    finally:

        server.server_close()