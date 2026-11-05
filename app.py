import os
import re
import sqlite3
import time
import hashlib
import secrets
from urllib.parse import urlparse
from flask import Flask, jsonify, redirect, request, make_response, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash

#============================================================================
# Настройки

folder_app = os.path.dirname(os.path.abspath(__file__))
folder_static = os.path.join(folder_app, "static")
database_path = os.path.join(folder_app, "tasker.db")

session_lifetime = 90 * 24 * 60 * 60
cookie_name = "session_token"
cookie_max_age = 400 * 24 * 60 * 60
login_attempts = 5
login_lock_time = 15 * 60

app = Flask(__name__, static_folder=None)



#============================================================================
# База данных

def open_database():
    connection = sqlite3.connect(database_path)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection

connection = open_database()
sqlite_version = connection.execute("SELECT sqlite_version()").fetchone()[0]
connection.close()

print("База данных:", database_path)
print("Версия SQLite:", sqlite_version)



#============================================================================
# Миграции

migration_1 = ["CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, login TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', is_blocked INTEGER NOT NULL DEFAULT 0, failed_attempts INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)", "CREATE TABLE sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, device TEXT NOT NULL, created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL)", "CREATE TABLE login_log (id INTEGER PRIMARY KEY AUTOINCREMENT, login TEXT NOT NULL, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, success INTEGER NOT NULL, device TEXT NOT NULL, created_at INTEGER NOT NULL)"] # пользователи, входы, журнал входов

migration_2 = ["ALTER TABLE users DROP COLUMN failed_attempts", "ALTER TABLE users DROP COLUMN locked_until", "CREATE INDEX login_log_login ON login_log (login, created_at)"] # попытки входа считаю по журналу

migrations = [migration_1, migration_2]

connection = open_database()
database_version = connection.execute("PRAGMA user_version").fetchone()[0]

for i in range(database_version, len(migrations)):
    connection.execute("BEGIN")
    for sql in migrations[i]:
        connection.execute(sql)
    connection.execute("PRAGMA user_version = " + str(i + 1))
    connection.commit()
    print("Применена миграция", i + 1)

database_version = connection.execute("PRAGMA user_version").fetchone()[0]
connection.close()

print("Версия структуры базы:", database_version)



#============================================================================
# Вход

dummy_hash = generate_password_hash("dummy_password_for_missing_login")


def hash_token(token):
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    return token_hash


def device_name(user_agent):
    system = "Устройство"
    if "iPhone" in user_agent: system = "iPhone"
    elif "iPad" in user_agent: system = "iPad"
    elif "Android" in user_agent: system = "Android"
    elif "Windows" in user_agent: system = "Windows"
    elif "Mac OS" in user_agent: system = "Mac"

    browser = "браузер"
    if "Edg/" in user_agent: browser = "Edge"
    elif "YaBrowser" in user_agent: browser = "Яндекс Браузер"
    elif "Firefox" in user_agent or "FxiOS" in user_agent: browser = "Firefox"
    elif "Chrome" in user_agent or "CriOS" in user_agent: browser = "Chrome"
    elif "Safari" in user_agent: browser = "Safari"

    name = system + " · " + browser
    return name


def start_session(connection, user_id):
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    connection.execute("DELETE FROM sessions WHERE last_seen < ?", (now - session_lifetime,))
    connection.execute("INSERT INTO sessions (user_id, token_hash, device, created_at, last_seen) VALUES (?, ?, ?, ?, ?)", (user_id, hash_token(token), device_name(request.headers.get("User-Agent", "")), now, now))
    connection.commit()
    return token


def current_user(connection):
    token = request.cookies.get(cookie_name)
    if token is None:
        return None

    now = int(time.time())
    user = connection.execute("SELECT sessions.id AS session_id, users.id, users.login FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ? AND sessions.last_seen > ? AND users.is_blocked = 0", (hash_token(token), now - session_lifetime)).fetchone()
    if user is None:
        return None

    connection.execute("UPDATE sessions SET last_seen = ? WHERE id = ?", (now, user["session_id"]))
    connection.commit()
    return user


def answer_error(message, code):
    answer = jsonify({"status": "error", "message": message})
    return answer, code


def answer_with_session(token, login):
    response = make_response(jsonify({"status": "ok", "login": login}))
    response.set_cookie(cookie_name, token, max_age=cookie_max_age, secure=True, httponly=True, samesite="Strict")
    return response


def write_login_log(connection, login, user_id, success):
    connection.execute("INSERT INTO login_log (login, user_id, success, device, created_at) VALUES (?, ?, ?, ?, ?)", (login[:64], user_id, success, device_name(request.headers.get("User-Agent", "")), int(time.time())))
    connection.commit()


def count_failed_logins(connection, login):
    now = int(time.time())
    last_success = connection.execute("SELECT COALESCE(MAX(created_at), 0) FROM login_log WHERE login = ? AND success = 1", (login[:64],)).fetchone()[0]
    count_failed = connection.execute("SELECT COUNT(*) FROM login_log WHERE login = ? AND success = 0 AND created_at > ? AND created_at > ?", (login[:64], now - login_lock_time, last_success)).fetchone()[0]
    return count_failed



#============================================================================
# Защита

@app.before_request
def check_origin():
    if request.method == "POST":
        origin = request.headers.get("Origin")
        if origin is not None and urlparse(origin).netloc != request.host:
            return answer_error("Запрос с чужого сайта", 403)


@app.after_request
def add_security_headers(response):
    response.headers["Content-Security-Policy"] = "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    response.headers["Strict-Transport-Security"] = "max-age=31536000"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "same-origin"
    return response



#============================================================================
# API

@app.route("/api/status")
def api_status():
    connection = open_database()
    count_tables = connection.execute("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table'").fetchone()[0]
    user = current_user(connection)
    connection.close()

    user_login = None
    if user is not None:
        user_login = user["login"]

    answer = {"status": "ok", "server_time": int(time.time()), "sqlite_version": sqlite_version, "count_tables": count_tables, "user": user_login}
    return jsonify(answer)


@app.route("/api/register", methods=["POST"])
def api_register():
    data = request.get_json(silent=True) or {}
    login = str(data.get("login", "")).strip().lower()
    password = str(data.get("password", ""))

    if re.fullmatch(r"[a-z0-9]{3,30}", login) is None:
        return answer_error("Логин – от 3 до 30 латинских букв и цифр", 400)
    if len(password) < 8 or len(password) > 128:
        return answer_error("Пароль – от 8 до 128 символов", 400)

    connection = open_database()
    login_taken = connection.execute("SELECT id FROM users WHERE login = ?", (login,)).fetchone()
    if login_taken is not None:
        connection.close()
        return answer_error("Этот логин уже занят", 409)

    cursor = connection.execute("INSERT INTO users (login, password_hash, created_at) VALUES (?, ?, ?)", (login, generate_password_hash(password), int(time.time())))
    token = start_session(connection, cursor.lastrowid)
    write_login_log(connection, login, cursor.lastrowid, 1)
    connection.close()

    return answer_with_session(token, login)


@app.route("/api/login", methods=["POST"])
def api_login():
    data = request.get_json(silent=True) or {}
    login = str(data.get("login", "")).strip().lower()
    password = str(data.get("password", ""))

    connection = open_database()
    if count_failed_logins(connection, login) >= login_attempts:
        connection.close()
        return answer_error("Слишком много попыток – попробуйте через 15 минут", 429)

    user = connection.execute("SELECT id, login, password_hash, is_blocked FROM users WHERE login = ?", (login,)).fetchone()

    password_hash = dummy_hash
    user_id = None
    if user is not None:
        password_hash = user["password_hash"]
        user_id = user["id"]
    password_ok = check_password_hash(password_hash, password[:128])

    if user is None or not password_ok or user["is_blocked"] == 1:
        write_login_log(connection, login, user_id, 0)
        connection.close()
        return answer_error("Неверный логин или пароль", 401)

    token = start_session(connection, user["id"])
    write_login_log(connection, login, user["id"], 1)
    connection.close()

    return answer_with_session(token, user["login"])


@app.route("/api/sessions")
def api_sessions():
    connection = open_database()
    user = current_user(connection)
    if user is None:
        connection.close()
        return answer_error("Нужно войти", 401)

    now = int(time.time())
    rows = connection.execute("SELECT id, device, last_seen FROM sessions WHERE user_id = ? AND last_seen > ? ORDER BY last_seen DESC", (user["id"], now - session_lifetime)).fetchall()
    connection.close()

    sessions_list = []
    for i in rows:
        sessions_list.append({"id": i["id"], "device": i["device"], "last_seen": i["last_seen"], "current": i["id"] == user["session_id"]})

    return jsonify({"status": "ok", "server_time": now, "sessions": sessions_list})


@app.route("/api/sessions/end", methods=["POST"])
def api_end_session():
    data = request.get_json(silent=True) or {}

    connection = open_database()
    user = current_user(connection)
    if user is None:
        connection.close()
        return answer_error("Нужно войти", 401)

    connection.execute("DELETE FROM sessions WHERE id = ? AND user_id = ?", (data.get("id"), user["id"]))
    connection.commit()
    connection.close()

    return jsonify({"status": "ok"})


@app.route("/api/logout", methods=["POST"])
def api_logout():
    data = request.get_json(silent=True) or {}

    connection = open_database()
    user = current_user(connection)
    if user is not None and data.get("everywhere") is True:
        connection.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
    elif user is not None:
        connection.execute("DELETE FROM sessions WHERE id = ?", (user["session_id"],))
    connection.commit()
    connection.close()

    response = make_response(jsonify({"status": "ok"}))
    response.delete_cookie(cookie_name, secure=True, httponly=True, samesite="Strict")
    return response



#============================================================================
# Страницы

@app.route("/")
def page_start():
    return redirect("/today.html")


@app.route("/<path:file_name>")
def static_file(file_name):
    return send_from_directory(folder_static, file_name)
