"""Point the app at a throwaway SQLite file before any test imports it.

``app.main`` runs ``create_all`` on import, so it needs a reachable database.
"""
from __future__ import annotations

import os
import tempfile

_DB_FILE = os.path.join(tempfile.mkdtemp(prefix="minikanban-unit-"), "unit.db")
os.environ["DATABASE_URL"] = f"sqlite:///{_DB_FILE}"
