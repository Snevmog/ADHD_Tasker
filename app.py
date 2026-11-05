import os
import re
import sqlite3
import time
import hashlib
import secrets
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

migrations = [migration_1]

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
    connection.close()

    return answer_with_session(token, login)


@app.route("/api/login", methods=["POST"])
def api_login():
    data = request.get_json(silent=True) or {}
    login = str(data.get("login", "")).strip().lower()
    password = str(data.get("password", ""))

    connection = open_database()
    user = connection.execute("SELECT id, login, password_hash, is_blocked FROM users WHERE login = ?", (login,)).fetchone()

    password_hash = dummy_hash
    if user is not None:
        password_hash = user["password_hash"]
    password_ok = check_password_hash(password_hash, password[:128])

    if user is None or not password_ok or user["is_blocked"] == 1:
        connection.close()
        return answer_error("Неверный логин или пароль", 401)

    token = start_session(connection, user["id"])
    connection.close()

    return answer_with_session(token, user["login"])



#============================================================================
# Страницы

@app.route("/")
def page_start():
    return redirect("/today.html")


@app.route("/<path:file_name>")
def static_file(file_name):
    return send_from_directory(folder_static, file_name)
