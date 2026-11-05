import os
import sqlite3
import time
from flask import Flask, jsonify, redirect, send_from_directory

#============================================================================
# Настройки

folder_app = os.path.dirname(os.path.abspath(__file__))
folder_static = os.path.join(folder_app, "static")
database_path = os.path.join(folder_app, "tasker.db")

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
# API

@app.route("/api/status")
def api_status():
    connection = open_database()
    count_tables = connection.execute("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table'").fetchone()[0]
    connection.close()

    answer = {"status": "ok", "server_time": int(time.time()), "sqlite_version": sqlite_version, "count_tables": count_tables}
    return jsonify(answer)



#============================================================================
# Страницы

@app.route("/")
def page_start():
    return redirect("/today.html")


@app.route("/<path:file_name>")
def static_file(file_name):
    return send_from_directory(folder_static, file_name)
