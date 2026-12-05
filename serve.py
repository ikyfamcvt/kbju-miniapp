# Локальный сервер для разработки.
# То же самое, что «python3 -m http.server 8000», но браузеру запрещено
# хранить старые копии файлов: после правок всегда загружается свежий код.
#
# Запуск:  python3 serve.py      Остановка: Ctrl+C
import http.server
import os

PORT = 8000


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


os.chdir(os.path.dirname(os.path.abspath(__file__)))
print(f'Открой в браузере: http://localhost:{PORT}  (остановить: Ctrl+C)')
http.server.ThreadingHTTPServer(('127.0.0.1', PORT), NoCacheHandler).serve_forever()
