@extends('emails.layouts.hsr', [
    'subjectLine' => 'Akun Anda Telah Aktif di HSRTECH Blog',
    'badgeText' => 'Akun Aktif',
    'badgeBg' => '#EEF7F0',
    'badgeColor' => '#2E8540',
    'badgeBorder' => '#CDE8D3',
])

@section('heading')
  Akun Anda kini sudah aktif
@endsection

@section('content')
  <p style="margin:0 0 14px 0;">
    Halo <strong>{{ $user->name }}</strong>,
  </p>
  <p style="margin:0 0 14px 0;">
    Pendaftaran akun Anda di <strong>HSRTECH Blog</strong> telah disetujui oleh administrator (<strong>{{ $approverName }}</strong>).
  </p>
  <p style="margin:0;">
    Anda sekarang dapat masuk menggunakan email dan kata sandi yang telah didaftarkan untuk mulai menulis dan mengelola artikel.
  </p>
@endsection

@section('cta')
  <table role="presentation" cellspacing="0" cellpadding="0" border="0">
    <tr>
      <td align="center" bgcolor="#D96B27" style="border-radius:12px;">
        <a href="{{ $loginUrl }}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;font-family:'Uncut Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;color:#FAF8F5;text-decoration:none;border-radius:12px;">
          Masuk ke Dasbor
        </a>
      </td>
    </tr>
  </table>
@endsection

@section('meta_box')
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-family:'Uncut Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;color:#4D4640;">
    <tr>
      <td style="padding:3px 0;color:#786F66;width:140px;">Email akun</td>
      <td style="padding:3px 0;font-family:'Geist Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#2C2825;">{{ $user->email }}</td>
    </tr>
    <tr>
      <td style="padding:3px 0;color:#786F66;">Peran</td>
      <td style="padding:3px 0;color:#2C2825;font-weight:600;">{{ $user->isAdmin() ? 'Administrator' : 'Penulis' }}</td>
    </tr>
    <tr>
      <td style="padding:3px 0;color:#786F66;">Status akun</td>
      <td style="padding:3px 0;color:#2E8540;font-weight:600;">Aktif &amp; Terverifikasi</td>
    </tr>
  </table>
@endsection

@section('fallback_url'){{ $loginUrl }}@endsection

@section('footer_note')
  Selamat menulis di HSRTECH Blog.
@endsection
