import os
import re
import sqlite3
import time
import hashlib
import secrets
import json
from urllib.parse import urlparse
import csv
import io
from flask import Flask, jsonify, redirect, request, make_response, send_from_directory, send_file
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

folder_backups = os.path.join(folder_app, "backups")
backups_to_keep = 14
sync_batch = 100
admin_page_size = 50
reset_code_lifetime = 24 * 60 * 60
common_passwords = ["12345678", "123456789", "1234567890", "0123456789", "87654321", "987654321", "0987654321", "12341234", "12121212", "11223344", "11112222", "12344321", "123123123", "123321123", "147258369", "159357456", "11111111", "00000000", "22222222", "33333333", "44444444", "55555555", "66666666", "77777777", "88888888", "99999999", "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd", "qwerty12", "qwerty123", "qwerty1234", "qwertyui", "qwertyuiop", "qwerty123456", "123456qwerty", "123qweasd", "qweasdzxc", "qwe123qwe", "asdfghjk", "asdfghjkl", "zxcvbnm1", "1q2w3e4r", "1q2w3e4r5t", "1q2w3e4r5t6y", "q1w2e3r4", "q1w2e3r4t5", "1qaz2wsx", "1qazxsw2", "zaq12wsx", "zaq1zaq1", "abc12345", "abcd1234", "abcdefgh", "a1b2c3d4", "iloveyou", "iloveyou1", "sunshine", "princess", "football", "baseball", "superman", "starwars", "trustno1", "welcome1", "admin123", "administrator", "computer", "internet", "whatever", "letmein1", "michael1", "jennifer", "1111111111", "йцукенгш", "йцукенгшщз", "пароль123", "пароль12"]

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 2 * 1024 * 1024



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

migration_3 = ["CREATE TABLE tasks (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', folder_id TEXT, parent_id TEXT, date TEXT, deadline_date TEXT, deadline_time TEXT, is_important INTEGER NOT NULL DEFAULT 0, is_quick INTEGER NOT NULL DEFAULT 0, estimate REAL, is_done INTEGER NOT NULL DEFAULT 0, done_at INTEGER, closed_by TEXT, is_deleted INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, field_times TEXT NOT NULL DEFAULT '{}', seq INTEGER NOT NULL DEFAULT 0)", "CREATE TABLE folders (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '#2E6E8E', is_deleted INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, field_times TEXT NOT NULL DEFAULT '{}', seq INTEGER NOT NULL DEFAULT 0)", "CREATE INDEX tasks_user_seq ON tasks (user_id, seq)", "CREATE INDEX folders_user_seq ON folders (user_id, seq)", "ALTER TABLE users ADD COLUMN data_version INTEGER NOT NULL DEFAULT 0"] # задачи и папки, версия данных пользователя

migration_4 = ["ALTER TABLE tasks ADD COLUMN time_start TEXT", "ALTER TABLE tasks ADD COLUMN time_end TEXT", "ALTER TABLE tasks DROP COLUMN is_important", "ALTER TABLE tasks DROP COLUMN is_quick"] # время у задачи, без «важной» и «быстрой»

migration_5 = ["CREATE TABLE categories (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL DEFAULT '', is_deleted INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, field_times TEXT NOT NULL DEFAULT '{}', seq INTEGER NOT NULL DEFAULT 0)", "CREATE INDEX categories_user_seq ON categories (user_id, seq)", "ALTER TABLE folders ADD COLUMN category_id TEXT", "ALTER TABLE tasks ADD COLUMN category_id TEXT"] # категории дня у папок и задач

migration_6 = ["ALTER TABLE tasks ADD COLUMN remind_days INTEGER"] # за сколько дней напоминать о дедлайне

migration_7 = ["ALTER TABLE tasks ADD COLUMN day_order INTEGER"] # порядок задач в дне

migration_8 = ["ALTER TABLE tasks ADD COLUMN list_order INTEGER"] # порядок задач без срока

migration_9 = ["ALTER TABLE tasks ADD COLUMN checklist TEXT NOT NULL DEFAULT ''"] # список в описании

migration_10 = ["ALTER TABLE tasks ADD COLUMN is_busy INTEGER NOT NULL DEFAULT 0", "ALTER TABLE tasks ADD COLUMN busy_until TEXT", "ALTER TABLE tasks ADD COLUMN busy_label TEXT NOT NULL DEFAULT ''"] # занятость

migration_11 = ["CREATE TABLE days (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, date TEXT, day_start TEXT, day_end TEXT, is_deleted INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, field_times TEXT NOT NULL DEFAULT '{}', seq INTEGER NOT NULL DEFAULT 0)", "CREATE INDEX days_user_seq ON days (user_id, seq)"] # распорядок дня

migration_12 = ["ALTER TABLE tasks ADD COLUMN repeat_unit TEXT NOT NULL DEFAULT ''", "ALTER TABLE tasks ADD COLUMN repeat_every INTEGER NOT NULL DEFAULT 1", "ALTER TABLE tasks ADD COLUMN repeat_days TEXT NOT NULL DEFAULT ''", "ALTER TABLE tasks ADD COLUMN repeat_skip TEXT NOT NULL DEFAULT ''"] # повторы

migration_13 = ["CREATE TABLE money_categories (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL DEFAULT '', parent_id TEXT, plan INTEGER NOT NULL DEFAULT 0, start_left INTEGER NOT NULL DEFAULT 0, is_deleted INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, field_times TEXT NOT NULL DEFAULT '{}', seq INTEGER NOT NULL DEFAULT 0)", "CREATE TABLE accounts (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL DEFAULT '', start_balance INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL DEFAULT '', is_deleted INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, field_times TEXT NOT NULL DEFAULT '{}', seq INTEGER NOT NULL DEFAULT 0)", "CREATE TABLE money_settings (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, salary INTEGER NOT NULL DEFAULT 0, is_started INTEGER NOT NULL DEFAULT 0, is_deleted INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, field_times TEXT NOT NULL DEFAULT '{}', seq INTEGER NOT NULL DEFAULT 0)", "CREATE INDEX money_categories_user_seq ON money_categories (user_id, seq)", "CREATE INDEX accounts_user_seq ON accounts (user_id, seq)", "CREATE INDEX money_settings_user_seq ON money_settings (user_id, seq)"] # категории денег, счета, зарплата

migration_14 = ["CREATE TABLE money_operations (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL DEFAULT '', amount INTEGER NOT NULL DEFAULT 0, account_id TEXT, category_id TEXT, subcategory_id TEXT, source TEXT NOT NULL DEFAULT '', target TEXT NOT NULL DEFAULT '', parts TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', is_deleted INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, field_times TEXT NOT NULL DEFAULT '{}', seq INTEGER NOT NULL DEFAULT 0)", "CREATE INDEX money_operations_user_seq ON money_operations (user_id, seq)", "UPDATE sessions SET device = replace(device, ' · ', ', ')", "UPDATE login_log SET device = replace(device, ' · ', ', ')"] # доходы, устройство через запятую
migration_15 = ["CREATE TABLE money_reserves (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL DEFAULT '', goal INTEGER NOT NULL DEFAULT 0, is_deleted INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, field_times TEXT NOT NULL DEFAULT '{}', seq INTEGER NOT NULL DEFAULT 0)", "CREATE INDEX money_reserves_user_seq ON money_reserves (user_id, seq)"] # резервы
migration_16 = ["ALTER TABLE tasks ADD COLUMN deadline_order INTEGER"] # порядок задач с одним днём дедлайна
migration_17 = ["ALTER TABLE money_operations ADD COLUMN place_id TEXT"] # на каком счёте лежат деньги резерва
migration_18 = ["ALTER TABLE money_reserves ADD COLUMN due_date TEXT", "ALTER TABLE money_reserves ADD COLUMN list_order INTEGER"]
migration_19 = ["CREATE TABLE reset_codes (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL)"] # коды для нового пароля от админа
migration_20 = ["UPDATE login_log SET device = 'Неизвестное устройство' WHERE device = 'Устройство, браузер'", "UPDATE login_log SET device = REPLACE(device, 'Устройство, ', '') WHERE device LIKE 'Устройство, %'", "UPDATE login_log SET device = REPLACE(device, ', браузер', '') WHERE device LIKE '%, браузер'", "UPDATE sessions SET device = 'Неизвестное устройство' WHERE device = 'Устройство, браузер'", "UPDATE sessions SET device = REPLACE(device, 'Устройство, ', '') WHERE device LIKE 'Устройство, %'", "UPDATE sessions SET device = REPLACE(device, ', браузер', '') WHERE device LIKE '%, браузер'"] # устройство без названия
migrations = [migration_1, migration_2, migration_3, migration_4, migration_5, migration_6, migration_7, migration_8, migration_9, migration_10, migration_11, migration_12, migration_13, migration_14, migration_15, migration_16, migration_17, migration_18, migration_19, migration_20]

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
    system = ""
    if "iPhone" in user_agent: system = "iPhone"
    elif "iPad" in user_agent: system = "iPad"
    elif "Android" in user_agent: system = "Android"
    elif "Windows" in user_agent: system = "Windows"
    elif "Mac OS" in user_agent: system = "Mac"

    browser = ""
    if "Edg/" in user_agent: browser = "Edge"
    elif "YaBrowser" in user_agent: browser = "Яндекс Браузер"
    elif "Firefox" in user_agent or "FxiOS" in user_agent: browser = "Firefox"
    elif "Chrome" in user_agent or "CriOS" in user_agent: browser = "Chrome"
    elif "Safari" in user_agent: browser = "Safari"

    name = system + ", " + browser
    if system == "" and browser == "": name = "Неизвестное устройство"
    elif system == "": name = browser
    elif browser == "": name = system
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
    user = connection.execute("SELECT sessions.id AS session_id, users.id, users.login, users.role FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ? AND sessions.last_seen > ? AND users.is_blocked = 0", (hash_token(token), now - session_lifetime)).fetchone()
    if user is None:
        return None

    connection.execute("UPDATE sessions SET last_seen = ? WHERE id = ?", (now, user["session_id"]))
    connection.commit()
    return user


def answer_error(message, code):
    answer = jsonify({"status": "error", "message": message})
    return answer, code


def answer_with_session(token, login, role):
    response = make_response(jsonify({"status": "ok", "login": login, "role": role}))
    response.set_cookie(cookie_name, token, max_age=cookie_max_age, secure=True, httponly=True, samesite="Strict")
    return response


def password_problem(password, login):
    if password.lower() in common_passwords:
        return "Этот пароль слишком частый – его легко подобрать, придумайте другой"
    if password.lower() == login.lower():
        return "Пароль совпадает с логином – придумайте другой"
    return None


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
# Синхронизация

task_fields = {"title": "text", "description": "text", "checklist": "text", "folder_id": "id", "category_id": "id", "parent_id": "id", "date": "date", "deadline_date": "date", "deadline_time": "time", "remind_days": "number", "time_start": "time", "time_end": "time", "day_order": "number", "list_order": "number", "deadline_order": "number", "estimate": "number", "is_busy": "bool", "busy_until": "date", "busy_label": "text", "repeat_unit": "text", "repeat_every": "number", "repeat_days": "text", "repeat_skip": "text", "is_done": "bool", "done_at": "number", "closed_by": "id", "is_deleted": "bool", "created_at": "number"}
folder_fields = {"name": "text", "color": "color", "category_id": "id", "is_deleted": "bool", "created_at": "number"}
category_fields = {"name": "text", "is_deleted": "bool", "created_at": "number"}
day_fields = {"date": "date", "day_start": "time", "day_end": "time", "is_deleted": "bool", "created_at": "number"}
money_category_fields = {"name": "text", "parent_id": "id", "plan": "number", "start_left": "number", "is_deleted": "bool", "created_at": "number"}
account_fields = {"name": "text", "start_balance": "number", "kind": "text", "is_deleted": "bool", "created_at": "number"}
money_settings_fields = {"salary": "number", "is_started": "bool", "is_deleted": "bool", "created_at": "number"}
money_operation_fields = {"kind": "text", "amount": "number", "account_id": "id", "category_id": "id", "subcategory_id": "id", "source": "text", "target": "text", "parts": "text", "note": "text", "place_id": "id", "is_deleted": "bool", "created_at": "number"}
money_reserve_fields = {"name": "text", "goal": "number", "due_date": "date", "list_order": "number", "is_deleted": "bool", "created_at": "number"}
sync_tables = {"tasks": task_fields, "folders": folder_fields, "categories": category_fields, "days": day_fields, "money_categories": money_category_fields, "accounts": account_fields, "money_settings": money_settings_fields, "money_operations": money_operation_fields, "money_reserves": money_reserve_fields}
bool_fields = ["is_done", "is_deleted", "is_busy", "is_started"]


def value_is_valid(kind, value):
    if kind == "bool":
        return isinstance(value, bool)
    if kind == "text":
        return isinstance(value, str) and len(value) <= 10000
    if kind == "color":
        return isinstance(value, str) and re.fullmatch(r"#[0-9A-Fa-f]{6}", value) is not None
    if value is None:
        return True
    if kind == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool) and 0 <= value < 10 ** 14
    if kind == "id":
        return isinstance(value, str) and re.fullmatch(r"[0-9a-f-]{36}", value) is not None
    if kind == "date":
        return isinstance(value, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", value) is not None
    if kind == "time":
        return isinstance(value, str) and re.fullmatch(r"\d{2}:\d{2}", value) is not None
    return False


def make_daily_backup():
    backup_path = os.path.join(folder_backups, "tasker-" + time.strftime("%Y-%m-%d") + ".db")
    if os.path.exists(backup_path):
        return

    os.makedirs(folder_backups, exist_ok=True)
    source = open_database()
    target = sqlite3.connect(backup_path)
    source.backup(target)
    target.close()
    source.close()

    for name in sorted(os.listdir(folder_backups))[:-backups_to_keep]:
        os.remove(os.path.join(folder_backups, name))


def apply_change(connection, user_id, change, time_shift, version):
    if not isinstance(change, dict) or change.get("store") not in sync_tables or not isinstance(change.get("id"), str) or not value_is_valid("id", change["id"]) or not isinstance(change.get("changes"), dict) or not value_is_valid("number", change.get("time")) or change.get("time") is None:
        return False

    table = change["store"]
    change_time = int(change["time"] + time_shift)
    record = connection.execute("SELECT user_id, is_deleted, updated_at, field_times FROM " + table + " WHERE id = ?", (change["id"],)).fetchone()
    if record is not None and (record["user_id"] != user_id or record["is_deleted"] == 1):
        return False

    field_times = {}
    updated_at = change_time
    if record is not None:
        field_times = json.loads(record["field_times"])
        updated_at = max(record["updated_at"], change_time)

    new_values = {}
    for field, value in change["changes"].items():
        if field not in sync_tables[table] or not value_is_valid(sync_tables[table][field], value):
            continue
        if (field == "is_deleted" and value is True) or change_time >= field_times.get(field, 0):
            new_values[field] = value
            field_times[field] = change_time

    if len(new_values) == 0:
        return False

    if record is None:
        connection.execute("INSERT INTO " + table + " (id, user_id, created_at) VALUES (?, ?, ?)", (change["id"], user_id, change_time))

    new_values["updated_at"] = updated_at
    new_values["field_times"] = json.dumps(field_times)
    new_values["seq"] = version
    set_part = ", ".join(name + " = ?" for name in new_values)
    connection.execute("UPDATE " + table + " SET " + set_part + " WHERE id = ?", (*new_values.values(), change["id"]))
    return True


def record_for_device(row):
    record = dict(row)
    for name in ["user_id", "field_times", "seq"]:
        del record[name]
    for name in bool_fields:
        if name in record:
            record[name] = record[name] == 1
    return record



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
    if password_problem(password, login) is not None:
        return answer_error(password_problem(password, login), 400)

    connection = open_database()
    login_taken = connection.execute("SELECT id FROM users WHERE login = ?", (login,)).fetchone()
    if login_taken is not None:
        connection.close()
        return answer_error("Этот логин уже занят", 409)

    cursor = connection.execute("INSERT INTO users (login, password_hash, created_at) VALUES (?, ?, ?)", (login, generate_password_hash(password), int(time.time())))
    token = start_session(connection, cursor.lastrowid)
    write_login_log(connection, login, cursor.lastrowid, 1)
    connection.close()

    return answer_with_session(token, login, "user")


@app.route("/api/login", methods=["POST"])
def api_login():
    data = request.get_json(silent=True) or {}
    login = str(data.get("login", "")).strip().lower()
    password = str(data.get("password", ""))

    connection = open_database()
    if count_failed_logins(connection, login) >= login_attempts:
        connection.close()
        return answer_error("Слишком много попыток – попробуйте через 15 минут", 429)

    user = connection.execute("SELECT id, login, role, password_hash, is_blocked FROM users WHERE login = ?", (login,)).fetchone()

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

    return answer_with_session(token, user["login"], user["role"])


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


@app.route("/api/password", methods=["POST"])
def api_password():
    data = request.get_json(silent=True) or {}
    current_password = str(data.get("current_password", ""))
    new_password = str(data.get("new_password", ""))
    if len(new_password) < 8 or len(new_password) > 128:
        return answer_error("Пароль – от 8 до 128 символов", 400)

    connection = open_database()
    user = current_user(connection)
    if user is None:
        connection.close()
        return answer_error("Нужно войти", 401)

    if count_failed_logins(connection, user["login"]) >= login_attempts:
        connection.close()
        return answer_error("Слишком много попыток – попробуйте через 15 минут", 429)

    password_hash = connection.execute("SELECT password_hash FROM users WHERE id = ?", (user["id"],)).fetchone()[0]
    if not check_password_hash(password_hash, current_password[:128]):
        write_login_log(connection, user["login"], user["id"], 0)
        connection.close()
        return answer_error("Неверный текущий пароль", 400)

    if new_password == current_password:
        connection.close()
        return answer_error("Новый пароль совпадает с текущим – придумайте другой", 400)

    if password_problem(new_password, user["login"]) is not None:
        connection.close()
        return answer_error(password_problem(new_password, user["login"]), 400)

    connection.execute("UPDATE users SET password_hash = ? WHERE id = ?", (generate_password_hash(new_password), user["id"]))
    connection.execute("DELETE FROM sessions WHERE user_id = ? AND id != ?", (user["id"], user["session_id"]))
    connection.commit()
    connection.close()

    return jsonify({"status": "ok"})


@app.route("/api/sync", methods=["POST"])
def api_sync():
    data = request.get_json(silent=True) or {}
    changes = data.get("changes")
    cursor = data.get("cursor")
    sent_at = data.get("sent_at")
    if not isinstance(changes, list) or len(changes) > sync_batch or not isinstance(cursor, int) or isinstance(cursor, bool) or cursor < 0 or not value_is_valid("number", sent_at) or sent_at is None:
        return answer_error("Неверный запрос", 400)

    connection = open_database()
    user = current_user(connection)
    if user is None:
        connection.close()
        return answer_error("Нужно войти", 401)

    make_daily_backup()

    connection.execute("BEGIN IMMEDIATE")
    data_version = connection.execute("SELECT data_version FROM users WHERE id = ?", (user["id"],)).fetchone()[0]
    if cursor > data_version:
        cursor = 0

    time_shift = time.time() * 1000 - sent_at
    changed = False
    for i in changes:
        if apply_change(connection, user["id"], i, time_shift, data_version + 1):
            changed = True

    if changed:
        data_version = data_version + 1
        connection.execute("UPDATE users SET data_version = ? WHERE id = ?", (data_version, user["id"]))

    records = {}
    for table in sync_tables:
        rows = connection.execute("SELECT * FROM " + table + " WHERE user_id = ? AND seq > ?", (user["id"], cursor)).fetchall()
        records[table] = [record_for_device(i) for i in rows]

    connection.commit()
    connection.close()

    return jsonify({"status": "ok", "cursor": data_version, "records": records})


@app.route("/api/reset", methods=["POST"])
def api_reset():
    data = request.get_json(silent=True) or {}
    login = str(data.get("login", "")).strip().lower()
    code = re.sub(r"\D", "", str(data.get("code", "")))
    password = str(data.get("password", ""))
    if len(password) < 8 or len(password) > 128:
        return answer_error("Пароль – от 8 до 128 символов", 400)

    connection = open_database()
    if count_failed_logins(connection, login) >= login_attempts:
        connection.close()
        return answer_error("Слишком много попыток – попробуйте через 15 минут", 429)

    user = connection.execute("SELECT users.id, users.login, users.role, reset_codes.code_hash FROM users JOIN reset_codes ON reset_codes.user_id = users.id WHERE users.login = ? AND users.is_blocked = 0 AND reset_codes.expires_at > ?", (login, int(time.time()))).fetchone()

    code_hash = dummy_hash
    user_id = None
    if user is not None:
        code_hash = user["code_hash"]
        user_id = user["id"]
    code_ok = check_password_hash(code_hash, code[:9])

    if user is None or not code_ok:
        write_login_log(connection, login, user_id, 0)
        connection.close()
        return answer_error("Неверный логин или код", 400)

    if user["role"] == "admin" and len(password) < 12:
        connection.close()
        return answer_error("Пароль админа – от 12 символов", 400)

    if password_problem(password, login) is not None:
        connection.close()
        return answer_error(password_problem(password, login), 400)

    connection.execute("UPDATE users SET password_hash = ? WHERE id = ?", (generate_password_hash(password), user["id"]))
    connection.execute("DELETE FROM reset_codes WHERE user_id = ?", (user["id"],))
    connection.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
    connection.commit()
    token = start_session(connection, user["id"])
    write_login_log(connection, login, user["id"], 1)
    connection.close()

    return answer_with_session(token, user["login"], user["role"])



#============================================================================
# Админка

admin_hints = {"text": "не больше 10 000 символов", "number": "число, например 1500", "id": "номер записи из 36 символов или пусто", "date": "дата вида 2026-12-15 или пусто", "time": "время вида 14:30 или пусто", "color": "цвет вида #2E6E8E", "bool": "1 или 0"}


def text_lower(value):
    if value is None:
        return ""
    return str(value).lower()


def open_admin_database():
    connection = open_database()
    connection.create_function("text_lower", 1, text_lower)
    return connection


def table_names(connection):
    rows = connection.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").fetchall()
    names = [i["name"] for i in rows]
    return names


def give_reset_code(connection, user_id):
    code = str(secrets.randbelow(10 ** 9)).zfill(9)
    connection.execute("INSERT OR REPLACE INTO reset_codes (user_id, code_hash, expires_at) VALUES (?, ?, ?)", (user_id, generate_password_hash(code), int(time.time()) + reset_code_lifetime))
    connection.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
    connection.commit()
    return code


def admin_value(kind, text):
    if kind == "bool":
        return text in ["1", "true", "True", "да"]
    if kind == "text":
        return text
    if text == "":
        return None
    if kind == "number":
        try:
            number = float(text.replace(",", "."))
        except ValueError:
            return "ошибка"
        if number == int(number):
            number = int(number)
        return number
    return text


@app.before_request
def check_admin():
    if request.path.startswith("/api/admin/"):
        connection = open_database()
        user = current_user(connection)
        connection.close()
        if user is None or user["role"] != "admin":
            return answer_error("Нужен вход администратора", 403)


@app.route("/api/admin/users")
def api_admin_users():
    search = text_lower(request.args.get("q", "").strip())
    offset = request.args.get("offset", 0, type=int)

    connection = open_admin_database()
    total = connection.execute("SELECT COUNT(*) FROM users WHERE instr(text_lower(login), ?) > 0", (search,)).fetchone()[0]
    rows = connection.execute("SELECT users.id, users.login, users.role, users.is_blocked, users.created_at, MAX(COALESCE((SELECT MAX(last_seen) FROM sessions WHERE user_id = users.id), 0), COALESCE((SELECT MAX(created_at) FROM login_log WHERE user_id = users.id AND success = 1), 0)) AS last_seen, (SELECT COUNT(*) FROM tasks WHERE user_id = users.id AND is_deleted = 0) AS count_tasks, (SELECT COUNT(*) FROM money_operations WHERE user_id = users.id AND is_deleted = 0) AS count_operations FROM users WHERE instr(text_lower(users.login), ?) > 0 ORDER BY users.role = 'admin' DESC, last_seen DESC LIMIT ? OFFSET ?", (search, admin_page_size, offset)).fetchall()
    connection.close()

    users_list = [dict(i) for i in rows]
    return jsonify({"status": "ok", "server_time": int(time.time()), "users": users_list, "total": total})


@app.route("/api/admin/user")
def api_admin_user():
    connection = open_database()
    user = connection.execute("SELECT id, login, role, is_blocked, created_at, (SELECT COUNT(*) FROM tasks WHERE user_id = users.id AND is_deleted = 0) AS count_tasks, (SELECT COUNT(*) FROM money_operations WHERE user_id = users.id AND is_deleted = 0) AS count_operations FROM users WHERE id = ?", (request.args.get("id"),)).fetchone()
    if user is None:
        connection.close()
        return answer_error("Такого пользователя нет", 404)

    now = int(time.time())
    sessions_list = connection.execute("SELECT id, device, last_seen FROM sessions WHERE user_id = ? AND last_seen > ? ORDER BY last_seen DESC", (user["id"], now - session_lifetime)).fetchall()
    connection.close()

    return jsonify({"status": "ok", "server_time": now, "user": dict(user), "sessions": [dict(i) for i in sessions_list]})


@app.route("/api/admin/block", methods=["POST"])
def api_admin_block():
    data = request.get_json(silent=True) or {}
    is_blocked = 0
    if data.get("blocked") is True:
        is_blocked = 1

    connection = open_database()
    connection.execute("UPDATE users SET is_blocked = ? WHERE id = ? AND role != 'admin'", (is_blocked, data.get("id")))
    if is_blocked == 1:
        connection.execute("DELETE FROM sessions WHERE user_id = ? AND user_id IN (SELECT id FROM users WHERE role != 'admin')", (data.get("id"),))
    connection.commit()
    connection.close()

    return jsonify({"status": "ok"})


@app.route("/api/admin/sessions/end", methods=["POST"])
def api_admin_end_sessions():
    data = request.get_json(silent=True) or {}

    connection = open_database()
    if data.get("session_id") is None:
        connection.execute("DELETE FROM sessions WHERE user_id = ? AND user_id IN (SELECT id FROM users WHERE role != 'admin')", (data.get("user_id"),))
    else:
        connection.execute("DELETE FROM sessions WHERE id = ? AND user_id = ?", (data.get("session_id"), data.get("user_id")))
    connection.commit()
    connection.close()

    return jsonify({"status": "ok"})


@app.route("/api/admin/reset_code", methods=["POST"])
def api_admin_reset_code():
    data = request.get_json(silent=True) or {}

    connection = open_database()
    user = connection.execute("SELECT id FROM users WHERE id = ? AND role != 'admin'", (data.get("id"),)).fetchone()
    if user is None:
        connection.close()
        return answer_error("Такого пользователя нет", 404)

    code = give_reset_code(connection, user["id"])
    connection.close()

    return jsonify({"status": "ok", "code": code})


@app.route("/api/admin/new_admin", methods=["POST"])
def api_admin_new_admin():
    data = request.get_json(silent=True) or {}
    login = str(data.get("login", "")).strip().lower()
    if re.fullmatch(r"[a-z0-9]{3,30}", login) is None:
        return answer_error("Логин – от 3 до 30 латинских букв и цифр", 400)

    connection = open_database()
    login_taken = connection.execute("SELECT id FROM users WHERE login = ?", (login,)).fetchone()
    if login_taken is not None:
        connection.close()
        return answer_error("Этот логин уже занят", 409)

    cursor = connection.execute("INSERT INTO users (login, password_hash, role, created_at) VALUES (?, ?, 'admin', ?)", (login, generate_password_hash(secrets.token_urlsafe(32)), int(time.time())))
    code = give_reset_code(connection, cursor.lastrowid)
    connection.close()

    return jsonify({"status": "ok", "id": cursor.lastrowid, "code": code})


@app.route("/api/admin/remove_admin", methods=["POST"])
def api_admin_remove_admin():
    data = request.get_json(silent=True) or {}

    connection = open_database()
    admin = current_user(connection)
    if data.get("id") == admin["id"]:
        connection.close()
        return answer_error("Снять права с себя нельзя", 400)

    connection.execute("UPDATE users SET role = 'user' WHERE id = ? AND role = 'admin'", (data.get("id"),))
    connection.execute("DELETE FROM sessions WHERE user_id = ?", (data.get("id"),))
    connection.commit()
    connection.close()

    return jsonify({"status": "ok"})


@app.route("/api/admin/delete_user", methods=["POST"])
def api_admin_delete_user():
    data = request.get_json(silent=True) or {}

    connection = open_database()
    user = connection.execute("SELECT id, login FROM users WHERE id = ? AND role != 'admin'", (data.get("id"),)).fetchone()
    if user is None or user["login"] != str(data.get("login", "")).strip().lower():
        connection.close()
        return answer_error("Логин не совпадает", 400)

    connection.execute("DELETE FROM users WHERE id = ?", (user["id"],))
    connection.commit()
    connection.close()

    return jsonify({"status": "ok"})


@app.route("/api/admin/log")
def api_admin_log():
    search = text_lower(request.args.get("q", "").strip())
    offset = request.args.get("offset", 0, type=int)
    time_from = request.args.get("from", 0, type=int)
    time_to = request.args.get("to", 10 ** 12, type=int)
    now = int(time.time())

    connection = open_admin_database()
    period = (search, time_from, time_to)
    rows = connection.execute("SELECT login, success, device, created_at FROM login_log WHERE instr(text_lower(login), ?) > 0 AND created_at >= ? AND created_at < ? ORDER BY id DESC LIMIT ? OFFSET ?", period + (admin_page_size + 1, offset)).fetchall()

    count_success = connection.execute("SELECT COUNT(*) FROM login_log WHERE success = 1 AND instr(text_lower(login), ?) > 0 AND created_at >= ? AND created_at < ?", period).fetchone()[0]
    count_failed = connection.execute("SELECT COUNT(*) FROM login_log WHERE success = 0 AND instr(text_lower(login), ?) > 0 AND created_at >= ? AND created_at < ?", period).fetchone()[0]
    count_new = connection.execute("SELECT COUNT(*) FROM users WHERE instr(text_lower(login), ?) > 0 AND created_at >= ? AND created_at < ?", period).fetchone()[0]

    locked = []
    for i in connection.execute("SELECT DISTINCT login FROM login_log WHERE success = 0 AND created_at > ?", (now - login_lock_time,)).fetchall():
        if count_failed_logins(connection, i["login"]) >= login_attempts:
            last_success = connection.execute("SELECT COALESCE(MAX(created_at), 0) FROM login_log WHERE login = ? AND success = 1", (i["login"],)).fetchone()[0]
            fifth = connection.execute("SELECT created_at FROM login_log WHERE login = ? AND success = 0 AND created_at > ? ORDER BY created_at DESC LIMIT 1 OFFSET ?", (i["login"], last_success, login_attempts - 1)).fetchone()[0]
            locked.append({"login": i["login"], "until": fifth + login_lock_time})
    connection.close()

    log_list = [dict(i) for i in rows[:admin_page_size]]
    stats = {"success": count_success, "failed": count_failed, "new_users": count_new, "locked": locked}
    return jsonify({"status": "ok", "server_time": now, "log": log_list, "more": len(rows) > admin_page_size, "stats": stats})


@app.route("/api/admin/tables")
def api_admin_tables():
    connection = open_database()
    tables_list = []
    for name in table_names(connection):
        count_rows = connection.execute("SELECT COUNT(*) FROM " + name).fetchone()[0]
        tables_list.append({"name": name, "rows": count_rows})
    connection.close()

    return jsonify({"status": "ok", "tables": tables_list})


@app.route("/api/admin/table")
def api_admin_table():
    name = request.args.get("name", "")
    search = text_lower(request.args.get("q", "").strip())
    offset = request.args.get("offset", 0, type=int)

    connection = open_admin_database()
    if name not in table_names(connection):
        connection.close()
        return answer_error("Такой таблицы нет", 404)

    columns = [i["name"] for i in connection.execute("PRAGMA table_info(" + name + ")").fetchall()]
    where_part = " OR ".join("instr(text_lower(" + i + "), ?) > 0" for i in columns)
    total = connection.execute("SELECT COUNT(*) FROM " + name + " WHERE " + where_part, [search] * len(columns)).fetchone()[0]
    rows = connection.execute("SELECT * FROM " + name + " WHERE " + where_part + " ORDER BY rowid DESC LIMIT ? OFFSET ?", [search] * len(columns) + [admin_page_size, offset]).fetchall()
    connection.close()

    rows_list = []
    for i in rows:
        row = dict(i)
        for column in columns:
            if column.endswith("_hash"):
                row[column] = "скрыто"
        rows_list.append(row)

    editable = {}
    if name in sync_tables:
        editable = {field: kind for field, kind in sync_tables[name].items() if field not in ["is_deleted", "created_at"]}

    return jsonify({"status": "ok", "columns": columns, "rows": rows_list, "total": total, "editable": editable, "can_delete": name in sync_tables})


@app.route("/api/admin/table_file")
def api_admin_table_file():
    name = request.args.get("name", "")

    connection = open_database()
    if name not in table_names(connection):
        connection.close()
        return answer_error("Такой таблицы нет", 404)

    cursor = connection.execute("SELECT * FROM " + name + " ORDER BY rowid")
    columns = [i[0] for i in cursor.description]
    text = io.StringIO()
    writer = csv.writer(text, delimiter=";")
    writer.writerow(columns)
    for i in cursor.fetchall():
        row = list(i)
        for n in range(len(columns)):
            if columns[n].endswith("_hash"):
                row[n] = "скрыто"
        writer.writerow(row)
    connection.close()

    data = io.BytesIO(text.getvalue().encode("utf-8-sig"))
    return send_file(data, mimetype="text/csv", as_attachment=True, download_name=name + "-" + time.strftime("%Y-%m-%d") + ".csv")


@app.route("/api/admin/database_file")
def api_admin_database_file():
    copy_path = os.path.join(folder_backups, "download.db")
    os.makedirs(folder_backups, exist_ok=True)
    source = open_database()
    target = sqlite3.connect(copy_path)
    source.backup(target)
    target.close()
    source.close()

    data = io.BytesIO(open(copy_path, "rb").read())
    os.remove(copy_path)
    return send_file(data, mimetype="application/octet-stream", as_attachment=True, download_name="tasker-" + time.strftime("%Y-%m-%d") + ".db")


@app.route("/api/admin/record", methods=["POST"])
def api_admin_record():
    data = request.get_json(silent=True) or {}
    table = data.get("table")
    values = data.get("values")
    if table not in sync_tables or not isinstance(values, dict) or not isinstance(data.get("id"), str):
        return answer_error("Эту таблицу нельзя править", 400)

    changes = {}
    if data.get("delete") is True:
        changes["is_deleted"] = True
    for field, text in values.items():
        if field not in sync_tables[table] or field in ["is_deleted", "created_at"]:
            continue
        value = admin_value(sync_tables[table][field], str(text))
        if not value_is_valid(sync_tables[table][field], value):
            return answer_error("В поле " + field + " нужно " + admin_hints[sync_tables[table][field]], 400)
        changes[field] = value

    connection = open_database()
    connection.execute("BEGIN IMMEDIATE")
    record = connection.execute("SELECT user_id FROM " + table + " WHERE id = ? AND is_deleted = 0", (data["id"],)).fetchone()
    if record is None:
        connection.rollback()
        connection.close()
        return answer_error("Запись уже удалена", 404)

    data_version = connection.execute("SELECT data_version FROM users WHERE id = ?", (record["user_id"],)).fetchone()[0]
    change = {"store": table, "id": data["id"], "changes": changes, "time": int(time.time() * 1000)}
    if apply_change(connection, record["user_id"], change, 0, data_version + 1):
        connection.execute("UPDATE users SET data_version = ? WHERE id = ?", (data_version + 1, record["user_id"]))
    connection.commit()
    connection.close()

    return jsonify({"status": "ok"})



#============================================================================
# Страницы

@app.route("/")
def page_start():
    return redirect("/today.html")


@app.route("/<path:file_name>")
def static_file(file_name):
    return send_from_directory(folder_static, file_name)
