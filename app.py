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
    return connection

connection = open_database()
sqlite_version = connection.execute("SELECT sqlite_version()").fetchone()[0]
connection.close()

print("База данных:", database_path)
print("Версия SQLite:", sqlite_version)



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
