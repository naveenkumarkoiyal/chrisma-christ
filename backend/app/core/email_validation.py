"""Strict email validation rejecting dummy, reserved, and disposable addresses."""

import dns.resolver
from email_validator import EmailNotValidError, validate_email

RESERVED_TEST_DOMAINS = frozenset(
    {
        "example.com",
        "example.org",
        "example.net",
    }
)

BLOCKED_EMAIL_DOMAINS = frozenset(
    {
        "test.com",
        "test.org",
        "test.net",
        "dummy.com",
        "fake.com",
        "fakemail.com",
        "sample.com",
        "invalid.com",
        "localhost",
        "localhost.localdomain",
        "domain.com",
        "email.com",
        "mail.com.invalid",
        "mailinator.com",
        "guerrillamail.com",
        "guerrillamail.info",
        "guerrillamail.net",
        "guerrillamail.org",
        "guerrillamail.biz",
        "guerrillamailblock.com",
        "sharklasers.com",
        "grr.la",
        "pokemail.net",
        "spam4.me",
        "10minutemail.com",
        "10minutemail.net",
        "tempmail.com",
        "temp-mail.org",
        "temp-mail.io",
        "mytemp.email",
        "yopmail.com",
        "yopmail.fr",
        "yopmail.net",
        "trashmail.com",
        "trashmail.net",
        "throwawaymail.com",
        "getnada.com",
        "nada.email",
        "dispostable.com",
        "mohmal.com",
        "maildrop.cc",
        "mintemail.com",
        "fakeinbox.com",
        "emailondeck.com",
        "mailnesia.com",
        "burnermail.io",
    }
)

BLOCKED_TLDS = (".test", ".example", ".invalid", ".local", ".localhost", ".arpa")


def _matches_domain_set(domain: str, domain_set: frozenset[str]) -> bool:
    return any(domain == d or domain.endswith(f".{d}") for d in domain_set)


def _build_dns_resolver() -> dns.resolver.Resolver:
    resolver = dns.resolver.Resolver()
    resolver.timeout = 2.5
    resolver.lifetime = 4.0
    return resolver


def validate_real_email(
    raw_email: str,
    *,
    check_dns: bool = True,
    allow_example_domain: bool = False,
    dns_resolver: dns.resolver.Resolver | None = None,
) -> str:
    """Validate syntax, block dummy/disposable domains, and verify DNS MX deliverability."""
    try:
        parsed = validate_email(raw_email.strip(), check_deliverability=False)
    except EmailNotValidError as exc:
        raise ValueError("Please enter a valid email address.") from exc

    normalized = parsed.normalized.lower()
    domain = parsed.domain.lower()

    if domain.endswith(BLOCKED_TLDS):
        raise ValueError("Dummy or reserved email domains are not allowed. Please use an active email.")

    if _matches_domain_set(domain, BLOCKED_EMAIL_DOMAINS):
        raise ValueError("Dummy or disposable email addresses are not allowed. Please use your real email.")

    if not allow_example_domain and _matches_domain_set(domain, RESERVED_TEST_DOMAINS):
        raise ValueError("Reserved test email domains are not allowed. Please use your real email.")

    if check_dns:
        resolver = dns_resolver or _build_dns_resolver()
        try:
            deliverable = validate_email(
                normalized,
                check_deliverability=True,
                dns_resolver=resolver,
            )
        except EmailNotValidError as exc:
            raise ValueError(
                "This email domain cannot receive mail. Please enter an actual active email address."
            ) from exc

        mx_records = getattr(deliverable, "mx", None) or []
        if not any(host for _, host in mx_records):
            raise ValueError(
                "This email domain has no valid mail server (MX record). Please use a real email address."
            )

    return normalized
