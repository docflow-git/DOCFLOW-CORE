<#ftl output_format="HTML">
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${msg("emailOtpHeading")}</title>
</head>
<body style="margin:0;padding:0;background:#f6f5fb;font-family:Poppins,'Segoe UI',Arial,sans-serif;color:#1c1830;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f5fb;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background:#ffffff;border:1px solid #e7e4f2;border-radius:20px;">
          <tr>
            <td style="padding:32px 32px 8px 32px;">
              <span style="display:inline-block;font-size:20px;font-weight:600;color:#5b3cc4;letter-spacing:-0.2px;">DocFlow</span>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 0 32px;">
              <h1 style="margin:0 0 8px 0;font-size:22px;font-weight:600;">${msg("emailOtpHeading")}</h1>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:22px;color:#5d5874;">${msg("emailOtpIntro")}</p>
              <div style="margin:0 0 24px 0;padding:16px;border-radius:14px;background:#f1edfd;text-align:center;font-size:32px;font-weight:600;letter-spacing:10px;color:#1c1830;font-family:'SFMono-Regular',Consolas,monospace;">${code}</div>
              <p style="margin:0 0 12px 0;font-size:14px;line-height:21px;color:#5d5874;">${msg("emailOtpExpiry", ttlMinutes)}</p>
              <p style="margin:0 0 32px 0;font-size:13px;line-height:20px;color:#8a85a0;">${msg("emailOtpIgnore")}</p>
            </td>
          </tr>
        </table>
        <p style="margin:16px 0 0 0;font-size:12px;color:#8a85a0;">&copy; DocFlow</p>
      </td>
    </tr>
  </table>
</body>
</html>
