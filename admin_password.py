import re
import sys
import time
import getpass
from werkzeug.security import generate_password_hash
from app import open_database, password_problem

#============================================================================
# Логин и пароль

if len(sys.argv) > 1:
    login = sys.argv[1].strip().lower()
else:
    login = input("Логин админа: ").strip().lower()

password = getpass.getpass("Новый пароль: ")
password_repeat = getpass.getpass("Пароль ещё раз: ")

if re.fullmatch(r"[a-z0-9]{3,30}", login) is None:
    sys.exit("Логин – от 3 до 30 латинских букв и цифр")
if password != password_repeat:
    sys.exit("Пароли не совпадают")
if len(password) < 12 or len(password) > 128:
    sys.exit("Пароль админа – от 12 до 128 символов")
if password_problem(password, login) is not None:
    sys.exit(password_problem(password, login))



#============================================================================
# Запись в базу

connection = open_database()
user = connection.execute("SELECT id, role FROM users WHERE login = ?", (login,)).fetchone()

if user is not None and user["role"] != "admin":
    connection.close()
    sys.exit("Это логин обычного пользователя – админом его сделать нельзя")

if user is None:
    connection.execute("INSERT INTO users (login, password_hash, role, created_at) VALUES (?, ?, 'admin', ?)", (login, generate_password_hash(password), int(time.time())))
    print("Админ создан:", login)
else:
    connection.execute("UPDATE users SET password_hash = ?, is_blocked = 0 WHERE id = ?", (generate_password_hash(password), user["id"]))
    connection.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
    print("Пароль админа изменён, все его входы завершены:", login)

connection.commit()
connection.close()
