"""Run isolated integration tests. Both servers are local to this test run."""

import os, sys, subprocess, threading
from pathlib import Path
from wsgiref.simple_server import make_server
from socketserver import ThreadingMixIn
from wsgiref.simple_server import WSGIServer

os.environ.update(GARAAD_TEST="1", DJANGO_SETTINGS_MODULE="config.settings")
import django

django.setup()
from django.core.management import call_command
from django.core.wsgi import get_wsgi_application
from django.conf import settings


class Server(ThreadingMixIn, WSGIServer):
    daemon_threads = True
    request_queue_size = 128


assert settings.DATABASES["default"]["NAME"].name == "browser.sqlite3"
call_command("migrate", verbosity=0)
with make_server(
    "127.0.0.1", 8000, get_wsgi_application(), server_class=Server
) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        result = subprocess.run(
            ["node", "browser.js"],
            cwd=Path(__file__).resolve().parent.parent / "frontend",
        )
    finally:
        server.shutdown()
    sys.exit(result.returncode)

