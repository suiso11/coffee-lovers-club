from app.storage.repository import cleanup_expired


def run_cleanup() -> int:
    return cleanup_expired()
