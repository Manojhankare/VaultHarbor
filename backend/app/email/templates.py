"""Transactional email templates."""

from __future__ import annotations

from html import escape

_ICON_URL = "https://vaultharbor.manojhankare.in/pages-static/brand/icon128.png"
_FONT = "Segoe UI, Roboto, Helvetica, Arial, sans-serif"
_MONO = "Consolas, Courier New, monospace"


def _code_chips(code: str) -> str:
    cells: list[str] = []
    for index, char in enumerate(code):
        if index:
            cells.append(
                '<td class="vh-gap" style="width:6px;font-size:0;line-height:0;">&nbsp;</td>'
            )
        cells.append(
            '<td class="vh-chip" align="center" width="36" height="44" '
            'style="width:36px;height:44px;background-color:#f3fbfe;border:1px solid #b6e9f8;'
            "border-radius:10px;font-family:"
            f"{_MONO};font-size:20px;line-height:44px;font-weight:700;color:#0b1220;\">"
            f"{escape(char)}</td>"
        )
    return "".join(cells)


def password_reset_email(*, code: str, ttl_minutes: int) -> tuple[str, str, str]:
    subject = "VaultHarbor password reset code"
    text = (
        f"Your VaultHarbor password reset code is: {code}\n\n"
        f"This code expires in {ttl_minutes} minutes.\n\n"
        "If you did not request this, you can ignore this email.\n\n"
        "— VaultHarbor · manojhankare.in"
    )
    chips = _code_chips(code)
    html = f"""\
<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>VaultHarbor password reset code</title>
  <style>
    :root {{ color-scheme: light dark; supported-color-schemes: light dark; }}
    @keyframes vh-glow {{
      0%, 100% {{ opacity: 0.45; }}
      50% {{ opacity: 1; }}
    }}
    @keyframes vh-flow {{
      0% {{ background-position: 0% 50%; }}
      100% {{ background-position: 200% 50%; }}
    }}
    .vh-glow {{ animation: vh-glow 3.4s ease-in-out infinite; }}
    .vh-flow {{
      background-image: linear-gradient(90deg, #0ec9fc, #0090f8, #8b5af2, #0ec9fc) !important;
      background-size: 200% 100% !important;
      animation: vh-flow 8s linear infinite;
    }}
    @media (prefers-color-scheme: dark) {{
      .vh-page {{ background-color: #070d18 !important; }}
      .vh-card {{ background-color: #0d1526 !important; border-color: #1a3348 !important; }}
      .vh-title {{ color: #f8fafc !important; }}
      .vh-muted {{ color: #94a3b8 !important; }}
      .vh-soft {{ color: #cbd5e1 !important; }}
      .vh-chip {{ background-color: #071018 !important; border-color: #0ec9fc !important; color: #f8fafc !important; }}
      .vh-glow {{
        background-color: #0d1526 !important;
        background-image: radial-gradient(ellipse at center, rgba(14,201,252,0.34) 0%, rgba(139,90,242,0.16) 46%, rgba(13,21,38,0) 72%) !important;
      }}
      .vh-link {{ color: #0ec9fc !important; }}
    }}
    @media (prefers-reduced-motion: reduce) {{
      .vh-glow, .vh-flow {{ animation: none !important; }}
    }}
  </style>
</head>
<body class="vh-page" style="margin:0;padding:0;background-color:#f4f7fb;">
  <table role="presentation" class="vh-page" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f7fb;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" class="vh-card" width="480" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:480px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:20px;">
          <tr>
            <td class="vh-glow" align="center" style="padding:28px 24px 8px;background-color:#ffffff;background-image:radial-gradient(ellipse at center, rgba(14,201,252,0.28) 0%, rgba(139,90,242,0.10) 46%, rgba(255,255,255,0) 72%);">
              <img src="{_ICON_URL}" width="72" height="72" alt="VaultHarbor" style="display:block;border:0;outline:none;text-decoration:none;" />
            </td>
          </tr>
          <tr>
            <td class="vh-flow" height="3" style="height:3px;line-height:3px;font-size:0;background-color:#0ec9fc;">&nbsp;</td>
          </tr>
          <tr>
            <td align="center" style="padding:26px 24px 0;font-family:{_FONT};">
              <div class="vh-title" style="font-size:22px;line-height:1.2;font-weight:700;color:#0b1220;">VaultHarbor</div>
              <div class="vh-muted" style="margin-top:8px;font-size:14px;line-height:1.4;color:#64748b;">Your password reset code</div>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:22px 16px 4px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>{chips}</tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="vh-soft" align="center" style="padding:18px 32px 0;font-family:{_FONT};font-size:14px;line-height:1.5;color:#334155;">
              This code expires in {ttl_minutes} minutes.
            </td>
          </tr>
          <tr>
            <td class="vh-muted" align="center" style="padding:8px 32px 4px;font-family:{_FONT};font-size:13px;line-height:1.5;color:#64748b;">
              If you did not request this, you can ignore this email.
            </td>
          </tr>
          <tr>
            <td class="vh-muted" align="center" style="padding:18px 24px 28px;font-family:{_FONT};font-size:12px;line-height:1.5;color:#64748b;">
              — VaultHarbor · <a class="vh-link" href="https://manojhankare.in" style="color:#0090f8;text-decoration:none;">manojhankare.in</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
"""
    return subject, text, html
