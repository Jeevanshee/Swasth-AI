import requests
try:
    r = requests.post("http://localhost:8000/api/register", json={"name": "Test", "email": "test456@gmail.com", "password": "password123"})
    print("STATUS:", r.status_code)
    print("TEXT:", r.text)
except Exception as e:
    print("ERROR:", e)
