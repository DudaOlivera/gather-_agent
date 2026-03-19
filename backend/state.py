import json
import os
from datetime import datetime
from config import RUNTIME_DIR, STATE_FILE, SENT_EMAILS_FILE


def ensure_runtime():
    os.makedirs(RUNTIME_DIR, exist_ok=True)

    if not os.path.exists(STATE_FILE):
        write_state("idle", "Aguardando")

    if not os.path.exists(SENT_EMAILS_FILE):
        with open(SENT_EMAILS_FILE, "w", encoding="utf-8") as f:
            json.dump([], f, ensure_ascii=False, indent=2)


def write_state(status: str, detail: str):
    ensure_runtime()
    payload = {
        "status": status,
        "detail": detail,
        "updated_at": datetime.now().isoformat()
    }
    with open(STATE_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)


def read_sent_ids():
    ensure_runtime()
    with open(SENT_EMAILS_FILE, "r", encoding="utf-8") as f:
        return set(json.load(f))


def add_sent_id(message_id: str):
    ids = list(read_sent_ids())
    if message_id not in ids:
        ids.append(message_id)
    with open(SENT_EMAILS_FILE, "w", encoding="utf-8") as f:
        json.dump(ids, f, ensure_ascii=False, indent=2)