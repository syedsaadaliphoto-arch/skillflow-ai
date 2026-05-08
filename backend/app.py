"""
SkillFlow AI — Flask application factory.

Run locally:
    python -m flask --app app run --debug
or via Docker Compose (preferred):
    docker compose up --build
"""

from __future__ import annotations

import os
from typing import Optional

from flask import Flask, jsonify

from config import BaseConfig, select_config
from extensions import cors, jwt, mongo


def create_app(config_class: Optional[type[BaseConfig]] = None) -> Flask:
    app = Flask(__name__)
    cfg = config_class or select_config()
    app.config.from_object(cfg)

    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )
    jwt.init_app(app)
    mongo.init_app(app)

    # Blueprints
    from auth.routes import auth_bp
    from content.routes import content_bp
    from analysis.routes import analysis_bp
    from chatbot.routes import chat_bp
    from admin.routes import admin_bp
    from market.routes import market_bp
    from gamification.routes import gam_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(content_bp, url_prefix="/api/content")
    app.register_blueprint(analysis_bp, url_prefix="/api/analysis")
    app.register_blueprint(chat_bp, url_prefix="/api/chat")
    app.register_blueprint(admin_bp, url_prefix="/api/admin")
    app.register_blueprint(market_bp, url_prefix="/api/market")
    app.register_blueprint(gam_bp, url_prefix="/api/gamification")

    @app.get("/api/health")
    def health() -> tuple:
        return jsonify(status="ok", service="skillflow-api"), 200

    @app.errorhandler(404)
    def _not_found(_e):  # pragma: no cover
        return jsonify(error="not_found"), 404

    @app.errorhandler(500)
    def _server_error(_e):  # pragma: no cover
        return jsonify(error="server_error"), 500

    return app


# Gunicorn entry-point: `gunicorn 'app:app'`.
app = create_app()


if __name__ == "__main__":  # pragma: no cover
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=app.config.get("DEBUG", False))
