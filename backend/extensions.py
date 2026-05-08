"""Flask extension singletons. Initialized in app.py via init_app(...) calls."""

from __future__ import annotations

from typing import Optional

from flask_cors import CORS
from flask_jwt_extended import JWTManager
from pymongo import MongoClient
from pymongo.database import Database

cors = CORS()
jwt = JWTManager()


class MongoExtension:
    """Thin wrapper so the rest of the app doesn't import pymongo directly."""

    def __init__(self) -> None:
        self._client: Optional[MongoClient] = None
        self._db: Optional[Database] = None

    def init_app(self, app) -> None:
        uri = app.config["MONGO_URI"]

        # Tests substitute mongomock so we don't need a running Mongo.
        if app.config.get("TESTING"):
            import mongomock  # type: ignore

            self._client = mongomock.MongoClient(uri)
        else:
            self._client = MongoClient(uri, serverSelectionTimeoutMS=5000)

        # The db name is the path segment of the Mongo URI.
        # mongomock follows the same convention.
        self._db = self._client.get_default_database() or self._client["skillflow"]

        # Indexes for the collections we touch frequently.
        self._db.users.create_index("email", unique=True)
        self._db.learning_paths.create_index("user_id")
        self._db.modules.create_index("path_id")
        self._db.resources.create_index("skill_id")

    @property
    def db(self) -> Database:
        if self._db is None:
            raise RuntimeError("MongoExtension.init_app was never called")
        return self._db


mongo = MongoExtension()
