from googleapiclient.errors import HttpError
from gmail_auth import get_gmail_service
from config import CHECK_QUERY


def _extract_header(headers, name):
    for h in headers:
        if h.get("name", "").lower() == name.lower():
            return h.get("value", "")
    return ""


def list_recent_messages(max_results=10):
    service = get_gmail_service()

    response = (
        service.users()
        .messages()
        .list(
            userId="me",
            q=CHECK_QUERY,
            maxResults=max_results
        )
        .execute()
    )

    return response.get("messages", [])


def get_message_metadata(message_id: str):
    service = get_gmail_service()

    msg = (
        service.users()
        .messages()
        .get(
            userId="me",
            id=message_id,
            format="metadata",
            metadataHeaders=["From", "Subject", "Date"]
        )
        .execute()
    )

    headers = msg.get("payload", {}).get("headers", [])

    return {
        "id": msg.get("id"),
        "threadId": msg.get("threadId"),
        "labelIds": msg.get("labelIds", []),
        "from": _extract_header(headers, "From"),
        "subject": _extract_header(headers, "Subject"),
        "date": _extract_header(headers, "Date"),
        "snippet": msg.get("snippet", "")
    }


def fetch_candidate_emails(max_results=10):
    try:
        messages = list_recent_messages(max_results=max_results)
        result = []
        for item in messages:
            result.append(get_message_metadata(item["id"]))
        return result
    except HttpError as e:
        raise RuntimeError(f"Erro Gmail API: {e}") from e