import re


URGENT_KEYWORDS = [
    "urgente", "urgência", "asap", "imediato", "hoje", "agora",
    "prazo", "deadline", "atrasado", "vence", "vencimento",
    "última chance", "prioridade", "importante",
    "segurança", "alerta", "login", "acesso", "senha", "verificação",
    "suspeito", "atividade", "bloqueado"
]

MEETING_KEYWORDS = [
    "reunião", "meeting", "call", "zoom", "meet", "agenda",
    "horário", "amanhã", "today", "tomorrow"
]

FINANCE_KEYWORDS = [
    "pagamento", "fatura", "boleto", "invoice", "nota fiscal",
    "financeiro", "cobrança", "orçamento", "budget", "pix"
]

CLIENT_KEYWORDS = [
    "cliente", "proposta", "contrato", "aprovação", "ajuste",
    "entrega", "projeto", "demanda", "briefing"
]

PERSONAL_KEYWORDS = [
    "convite", "parabéns", "feliz", "evento", "família", "amigo"
]


def normalize_text(text: str) -> str:
    text = text or ""
    text = text.replace("\n", " ").replace("\r", " ")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def split_sentences(text: str) -> list[str]:
    if not text:
        return []
    parts = re.split(r"(?<=[.!?])\s+", text)
    return [p.strip() for p in parts if p.strip()]


def score_priority(text: str, subject: str) -> str:
    combined = f"{subject} {text}".lower()

    urgent_hits = sum(1 for word in URGENT_KEYWORDS if word in combined)
    meeting_hits = sum(1 for word in MEETING_KEYWORDS if word in combined)
    finance_hits = sum(1 for word in FINANCE_KEYWORDS if word in combined)

    if urgent_hits >= 2:
        return "ALTA"

    if urgent_hits >= 1 and (meeting_hits >= 1 or finance_hits >= 1):
        return "ALTA"

    if finance_hits >= 1 or meeting_hits >= 1:
        return "MÉDIA"

    return "BAIXA"


def detect_category(text: str, subject: str) -> str:
    combined = f"{subject} {text}".lower()

    scores = {
        "Financeiro": sum(1 for word in FINANCE_KEYWORDS if word in combined),
        "Reunião": sum(1 for word in MEETING_KEYWORDS if word in combined),
        "Cliente/Projeto": sum(1 for word in CLIENT_KEYWORDS if word in combined),
        "Pessoal": sum(1 for word in PERSONAL_KEYWORDS if word in combined),
    }

    best_category = max(scores, key=scores.get)
    if scores[best_category] == 0:
        return "Geral"
    return best_category


def extract_main_point(subject: str, snippet: str) -> str:
    clean_subject = normalize_text(subject)
    clean_snippet = normalize_text(snippet)

    text = f"{clean_subject}. {clean_snippet}".lower()

    # Ajustes mais inteligentes
    if "segurança" in text or "login" in text:
        return "Alerta de segurança detectado na sua conta. Verifique se foi você."

    if "vaga" in text or "contratando" in text:
        return "Nova oportunidade de emprego disponível."

    if "reunião" in text or "meeting" in text:
        return "Convite ou atualização de reunião."

    if "pagamento" in text or "fatura" in text:
        return "Informação financeira ou cobrança recebida."

    # fallback
    sentences = split_sentences(clean_snippet)

    if sentences:
        first = sentences[0]
        if len(first) > 150:
            first = first[:147] + "..."
    else:
        first = clean_snippet[:150]

    return first or "Resumo indisponível."

def suggest_action(category: str, priority: str, text: str) -> str:
    lower_text = text.lower()

    if priority == "ALTA":
        if category == "Financeiro":
            return "Verificar valores e responder hoje."
        if category == "Reunião":
            return "Confirmar presença ou horário o quanto antes."
        if category == "Cliente/Projeto":
            return "Responder rápido e alinhar próximos passos."
        return "Responder o quanto antes."

    if priority == "MÉDIA":
        if "anexo" in lower_text or "documento" in lower_text:
            return "Ler os detalhes e responder quando possível."
        if category == "Reunião":
            return "Checar agenda e confirmar disponibilidade."
        return "Avaliar e responder em breve."

    return "Pode revisar depois, sem urgência imediata."


def summarize_email(email_data: dict) -> str:
    subject = normalize_text(email_data.get("subject", ""))
    snippet = normalize_text(email_data.get("snippet", ""))

    category = detect_category(snippet, subject)
    priority = score_priority(snippet, subject)
    main_point = extract_main_point(subject, snippet)
    action = suggest_action(category, priority, snippet)

    return (
        f"🧠 Resumo: {main_point}\n"
        f"📂 Categoria: {category}\n"
        f"⚠️ Prioridade: {priority}\n"
        f"👉 Ação sugerida: {action}"
    )