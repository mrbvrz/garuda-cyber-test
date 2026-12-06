@extends('emails.layouts.hsr', [
    'subjectLine' => 'Undangan Bergabung ke HSRTECH Blog',
    'badgeText' => 'Undangan Penulis',
    'badgeBg' => '#FFF3EC',
    'badgeColor' => '#D96B27',
    'badgeBorder' => '#F5D4BF',
])

@section('heading')
  Anda diundang bergabung ke HSRTECH Blog
@endsection

@section('content')
  <p style="margin:0 0 14px 0;">
    Halo <strong>{{ $user->name }}</strong>,
  </p>
  <p style="margin:0 0 14px 0;">
    Administrator (<strong>{{ $inviterName }}</strong>) mengundang Anda untuk bergabung ke <strong>HSRTECH Blog</strong> sebagai
    <strong>{{ $user->isAdmin() ? 'Administrator' : 'Penulis' }}</strong>.
  </p>
  <p style="margin:0;">
    Klik tombol di bawah ini untuk memverifikasi email Anda, mengatur kata sandi pribadi, dan mengaktifkan akun.
  </p>
@endsection

@section('cta')
  <table role="presentation" cellspacing="0" cellpadding="0" border="0">
    <tr>
      <td align="center" bgcolor="#D96B27" style="border-radius:12px;">
        <a href="{{ $activationUrl }}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;font-family:'Uncut Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;color:#FAF8F5;text-decoration:none;border-radius:12px;">
          Aktifkan Akun Sekarang
        </a>
      </td>
    </tr>
  </table>
@endsection

@section('meta_box')
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-family:'Uncut Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;color:#4D4640;">
    <tr>
      <td style="padding:3px 0;color:#786F66;width:140px;">Email akun</td>
      <td style="padding:3px 0;font-family:'Geist Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#2C2825;font-weight:500;">{{ $user->email }}</td>
    </tr>
    <tr>
      <td style="padding:3px 0;color:#786F66;">Peran ditetapkan</td>
      <td style="padding:3px 0;color:#2C2825;font-weight:600;">{{ $user->isAdmin() ? 'Administrator' : 'Penulis' }}</td>
    </tr>
    <tr>
      <td style="padding:3px 0;color:#786F66;">Masa berlaku tautan</td>
      <td style="padding:3px 0;font-family:'Geist Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#2C2825;">{{ $expiresInHours }} jam sejak dikirim</td>
    </tr>
  </table>
@endsection

@section('fallback_url'){{ $activationUrl }}@endsection

@section('footer_note')
  Jika Anda tidak merasa mengharapkan undangan ini, Anda dapat mengabaikan email ini dengan aman.
@endsection
