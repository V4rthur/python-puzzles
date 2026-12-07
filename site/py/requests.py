"""A stand-in for requests, for learning lesson 14: Python in the browser has no internet.

It answers a few fixed practice addresses. py-worker.js loads it, and so do the tests.
"""
import json

_SITE = 'https://api.example.com/'
_PAGES = {
    'books/1': {'title': 'Dunyo', 'pages': 200},
    'books/2': {'title': 'Navoiy', 'pages': 320},
    'team': {'name': 'Owls', 'coach': {'name': 'Nodira'}, 'players': ['Aziz', 'Sevara']},
    'weather?city=Bukhara': {'city': 'Bukhara', 'temp': 24},
    'weather?city=Khiva': {'city': 'Khiva', 'temp': 27},
}


class Response:
    def __init__(self, status, body):
        self.status_code = status
        self._text = json.dumps(body)

    def json(self):
        return json.loads(self._text)


def get(url, params=None, timeout=None):
    if params:
        url += '?' + '&'.join(f'{k}={v}' for k, v in params.items())
    path = url[len(_SITE):] if url.startswith(_SITE) else None
    if path == 'down':
        return Response(500, {'error': 'server error'})
    if path in _PAGES:
        return Response(200, _PAGES[path])
    return Response(404, {'error': 'not found'})
