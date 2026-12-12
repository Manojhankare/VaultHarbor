"""Transactional email templates."""

from __future__ import annotations

from html import escape

_ICON_URL = "https://vaultharbor.manojhankare.in/pages-static/brand/icon128.png"
_FONT = "Segoe UI, Roboto, Helvetica, Arial, sans-serif"
_MONO = "Consolas, Courier New, monospace"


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
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light only" />
  <meta name="supported-color-schemes" content="light only" />
  <title>VaultHarbor password reset code</title>
</head>
<body bgcolor="#e8eef6" style="margin:0;padding:0;background-color:#e8eef6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#e8eef6" style="background-color:#e8eef6;">
    <tr>
      <td align="center" style="padding:28px 16px;">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:480px;background-color:#ffffff;border-radius:22px;">
          <tr>
            <td align="center" bgcolor="#0090f8" style="padding:32px 24px 26px;background-color:#0090f8;background-image:linear-gradient(135deg,#0ec9fc 0%,#0090f8 48%,#8b5af2 100%);border-radius:22px 22px 0 0;">
              <img src="{_ICON_URL}" width="84" height="84" alt="VaultHarbor" style="display:block;border:0;outline:none;text-decoration:none;" />
              <div style="margin-top:14px;font-family:{_FONT};font-size:13px;line-height:1.2;font-weight:700;letter-spacing:0.28em;color:#ffffff;">VAULTHARBOR</div>
              <div style="margin-top:6px;font-family:{_FONT};font-size:16px;line-height:1.3;color:#f8fafc;">Your control.</div>
            </td>
          </tr>
          <tr>
            <td bgcolor="#ffffff" style="background-color:#ffffff;padding:0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="34%" height="6" bgcolor="#0ec9fc" style="width:34%;height:6px;line-height:6px;font-size:0;background-color:#0ec9fc;">&nbsp;</td>
                  <td width="33%" height="6" bgcolor="#0090f8" style="width:33%;height:6px;line-height:6px;font-size:0;background-color:#0090f8;">&nbsp;</td>
                  <td width="33%" height="6" bgcolor="#8b5af2" style="width:33%;height:6px;line-height:6px;font-size:0;background-color:#8b5af2;">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" bgcolor="#ffffff" style="padding:28px 28px 0;background-color:#ffffff;font-family:{_FONT};">
              <div style="font-size:12px;line-height:1.2;font-weight:700;letter-spacing:0.16em;color:#8b5af2;">PASSWORD RESET</div>
              <div style="margin-top:10px;font-size:22px;line-height:1.25;font-weight:700;color:#0b1220;">Your code</div>
            </td>
          </tr>
          <tr>
            <td align="center" bgcolor="#ffffff" style="padding:18px 28px 0;background-color:#ffffff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0b1220" style="width:100%;background-color:#0b1220;border:3px solid #0ec9fc;border-radius:16px;">
                <tr>
                  <td align="center" bgcolor="#0b1220" style="padding:8px 16px 0;background-color:#0b1220;font-family:{_FONT};font-size:11px;line-height:1.2;font-weight:700;letter-spacing:0.18em;color:#8b5af2;">COPY THIS CODE</td>
                </tr>
                <tr>
                  <td align="center" bgcolor="#0b1220" style="padding:8px 16px 20px;background-color:#0b1220;font-family:{_MONO};font-size:34px;line-height:1.1;font-weight:700;letter-spacing:0.06em;color:#7ee9ff;">
                    {safe_code}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" bgcolor="#ffffff" style="padding:14px 28px 0;background-color:#ffffff;font-family:{_FONT};font-size:13px;line-height:1.4;color:#64748b;">
              Paste this code in the VaultHarbor extension.
            </td>
          </tr>
          <tr>
            <td align="center" bgcolor="#ffffff" style="padding:18px 28px 0;background-color:#ffffff;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" bgcolor="#eefbff" style="background-color:#eefbff;border-radius:999px;">
                <tr>
                  <td bgcolor="#eefbff" style="padding:8px 16px;background-color:#eefbff;border:1px solid #0ec9fc;font-family:{_FONT};font-size:13px;line-height:1.3;font-weight:700;color:#0369a1;">
                    Expires in {ttl_minutes} minutes
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" bgcolor="#ffffff" style="padding:16px 32px 0;background-color:#ffffff;font-family:{_FONT};font-size:13px;line-height:1.5;color:#64748b;">
              If you did not request this, you can ignore this email.
            </td>
          </tr>
          <tr>
            <td align="center" bgcolor="#ffffff" style="padding:20px 24px 26px;background-color:#ffffff;font-family:{_FONT};font-size:12px;line-height:1.5;color:#94a3b8;">
              <a href="https://vaultharbor.manojhankare.in" style="color:#0090f8;text-decoration:none;font-weight:700;">vaultharbor.manojhankare.in</a>
              <span style="color:#cbd5e1;"> · </span>
              <a href="https://manojhankare.in" style="color:#8b5af2;text-decoration:none;font-weight:700;">manojhankare.in</a>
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
