from ai_summary import summarize_email

IMPORTANT_SENDERS = {
    "boss@empresa.com",
    "rh@empresa.com",
    "financeiro@empresa.com",
}

IMPORTANT_KEYWORDS = [
    "urgente",
    "important",
    "importante",
    "prazo",
    "deadline",
    "reunião",
    "meeting",
    "pagamento",
    "fatura",
    "invoice",
    "cliente",
    "aprovação",
    "approval",
]


def is_important_email(email_data: dict) -> bool:
    labels = set(email_data.get("labelIds", []))
    subject = (email_data.get("subject") or "").lower()
    sender = (email_data.get("from") or "").lower()
    snippet = (email_data.get("snippet") or "").lower()

    if "IMPORTANT" in labels:
        return True

    if any(s in sender for s in IMPORTANT_SENDERS):
        return True

    text = f"{subject} {snippet}"
    if any(word in text for word in IMPORTANT_KEYWORDS):
        return True

    return False


def build_whatsapp_summary(email_data: dict) -> str:
    resumo_ia = summarize_email(email_data)

    return (
        "📩 *Email importante encontrado*\n\n"
        f"*De:* {email_data.get('from', 'Desconhecido')}\n"
        f"*Assunto:* {email_data.get('subject', 'Sem assunto')}\n"
        f"*Resumo IA:* {resumo_ia}\n"
    )