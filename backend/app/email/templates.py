"""Transactional email templates."""

from __future__ import annotations

from html import escape

_ICON_URL = "https://vaultharbor.manojhankare.in/pages-static/brand/icon128.png"
_FONT = "Segoe UI, Roboto, Helvetica, Arial, sans-serif"


def password_reset_email(*, code: str, ttl_minutes: int) -> tuple[str, str, str]:
    subject = "VaultHarbor password reset code"
    text = (
        f"Your VaultHarbor password reset code is: {code}\n\n"
        f"This code expires in {ttl_minutes} minutes.\n\n"
        "If you did not request this, you can ignore this email.\n\n"
        "— VaultHarbor · manojhankare.in"
    )
    safe_code = escape(code)
    html = f"""\
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>VaultHarbor password reset code</title>
</head>
<body style="margin:0;padding:0;background-color:#000814;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#000814;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:480px;background-color:#000814;border:1px solid #123044;border-radius:16px;">
          <tr>
            <td align="center" style="padding:36px 24px 20px;background-color:#000814;background-image:radial-gradient(ellipse at center, rgba(14,201,252,0.22) 0%, rgba(139,90,242,0.10) 42%, #000814 72%);">
              <img src="{_ICON_URL}" width="72" height="72" alt="VaultHarbor" style="display:block;border:0;outline:none;text-decoration:none;" />
            </td>
          </tr>
          <tr>
            <td height="3" style="height:3px;line-height:3px;font-size:0;background-color:#0ec9fc;background-image:linear-gradient(90deg,#0ec9fc 0%,#0090f8 50%,#8b5af2 100%);">&nbsp;</td>
          </tr>
          <tr>
            <td align="center" style="padding:28px 24px 0;font-family:{_FONT};">
              <div style="font-size:22px;line-height:1.2;font-weight:700;color:#f1f5f9;">VaultHarbor</div>
              <div style="margin-top:8px;font-size:14px;line-height:1.4;color:#94a3b8;">Your password reset code</div>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:22px 24px 4px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="background-color:#001428;border:1px solid #0ec9fc;border-radius:12px;">
                <tr>
                  <td align="center" style="padding:16px 28px;font-family:Consolas, Courier New, monospace;font-size:28px;line-height:1.2;font-weight:700;letter-spacing:0.28em;color:#f8fafc;background-color:#001428;">
                    {safe_code}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:16px 32px 0;font-family:{_FONT};font-size:14px;line-height:1.5;color:#cbd5e1;">
              This code expires in {ttl_minutes} minutes.
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:8px 32px 4px;font-family:{_FONT};font-size:13px;line-height:1.5;color:#64748b;">
              If you did not request this, you can ignore this email.
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:20px 24px 28px;font-family:{_FONT};font-size:12px;line-height:1.5;color:#64748b;">
              — VaultHarbor · <a href="https://manojhankare.in" style="color:#0ec9fc;text-decoration:none;">manojhankare.in</a>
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
