<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{{ $subjectLine ?? 'HSRTECH Blog' }}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
</head>
<body style="margin:0;padding:0;background-color:#FAF8F5;color:#2C2825;font-family:'Uncut Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  @php
    $logoPath = public_path('images/hsrtech-logo.png');
    $logoSrc = (isset($message) && is_file($logoPath))
        ? $message->embedData((string) file_get_contents($logoPath), 'hsrtech-logo.png', 'image/png')
        : asset('images/hsrtech-logo.png');
  @endphp
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;background-color:#FFFFFF;background-image:radial-gradient(ellipse 90% 42% at 50% 0%, rgba(217,107,39,0.16) 0%, rgba(217,107,39,0.05) 48%, rgba(255,255,255,0) 78%),linear-gradient(180deg, #FBECE1 0%, #FDF6F0 24%, #FFFFFF 54%);border:1px solid #E7E1D8;border-radius:20px;overflow:hidden;box-shadow:0 18px 40px -28px rgba(44,40,37,0.18);">
          <!-- Unified Header (same surface & dashboard top orange wash, embedded PNG logo matched to website) -->
          <tr>
            <td style="padding:28px 32px 0 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <img
                      src="{{ $logoSrc }}"
                      alt="HSRTECH"
                      width="95"
                      height="32"
                      style="display:block;height:32px;width:auto;border:0;outline:none;text-decoration:none;"
                    />
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Unified Content -->
          <tr>
            <td style="padding:22px 32px 32px 32px;">
              @isset($badgeText)
                <div style="margin-bottom:16px;">
                  <span style="display:inline-block;border-radius:999px;padding:5px 12px;font-family:'Uncut Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;font-weight:600;letter-spacing:0.01em;background-color:{{ $badgeBg ?? '#FFF3EC' }};color:{{ $badgeColor ?? '#D96B27' }};border:1px solid {{ $badgeBorder ?? '#F5D4BF' }};">
                    {{ $badgeText }}
                  </span>
                </div>
              @endisset

              <h1 style="margin:0 0 14px 0;font-family:'Uncut Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:22px;line-height:1.25;font-weight:700;letter-spacing:-0.02em;color:#2C2825;">
                @yield('heading')
              </h1>

              <div style="font-family:'Uncut Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#4D4640;">
                @yield('content')
              </div>

              @hasSection('cta')
                <div style="margin:26px 0 8px 0;">
                  @yield('cta')
                </div>
              @endif

              @hasSection('meta_box')
                <div style="margin-top:24px;background-color:#FAF8F5;border:1px solid #E7E1D8;border-radius:14px;padding:16px 18px;">
                  @yield('meta_box')
                </div>
              @endif

              @hasSection('fallback_url')
                <div style="margin-top:22px;padding-top:18px;border-top:1px solid #EFEAE2;">
                  <p style="margin:0 0 8px 0;font-family:'Uncut Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#786F66;">
                    Jika tombol di atas tidak berfungsi, salin dan buka tautan berikut di browser Anda:
                  </p>
                  <p style="margin:0;padding:10px 12px;background-color:#F2EFE9;border:1px solid #E4DDD2;border-radius:10px;font-family:'Geist Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:1.5;color:#2C2825;word-break:break-all;">
                    @yield('fallback_url')
                  </p>
                </div>
              @endif
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#F6F2EB;padding:20px 32px;border-top:1px solid #E7E1D8;">
              <p style="margin:0 0 6px 0;font-family:'Uncut Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#665E57;">
                @yield('footer_note', 'Email ini dikirim otomatis oleh HSRTECH Blog.')
              </p>
              <p style="margin:0;font-family:'Geist Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:#8B8178;">
                © 2026 HSRTECH Blog · hsrtech.id
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
