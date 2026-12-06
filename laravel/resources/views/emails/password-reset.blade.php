@extends('emails.layouts.hsr', [
    'subjectLine' => 'Atur Ulang Kata Sandi Akun HSRTECH Blog',
    'badgeText' => 'Pemulihan Kata Sandi',
    'badgeBg' => '#FFF3EC',
    'badgeColor' => '#D96B27',
    'badgeBorder' => '#F5D4BF',
])

@section('heading')
  Permintaan pengaturan ulang kata sandi
@endsection

@section('content')
  <p style="margin:0 0 14px 0;">
    Halo <strong>{{ $user->name }}</strong>,
  </p>
  <p style="margin:0 0 14px 0;">
    Kami menerima permintaan untuk mengatur ulang kata sandi akun <strong>HSRTECH Blog</strong> Anda. Klik tombol di bawah ini untuk menetapkan kata sandi baru.
  </p>
  <p style="margin:0;">
    Tautan ini berlaku selama <strong>{{ $expiresInMinutes }} menit</strong> dan hanya dapat digunakan satu kali.
  </p>
@endsection

@section('cta')
  <table role="presentation" cellspacing="0" cellpadding="0" border="0">
    <tr>
      <td align="center" bgcolor="#D96B27" style="border-radius:12px;">
        <a href="{{ $resetUrl }}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;font-family:'Uncut Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;color:#FAF8F5;text-decoration:none;border-radius:12px;">
          Atur Ulang Kata Sandi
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
      <td style="padding:3px 0;color:#786F66;">Batas waktu</td>
      <td style="padding:3px 0;font-family:'Geist Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#2C2825;">{{ $expiresInMinutes }} menit</td>
    </tr>
  </table>
@endsection

@section('fallback_url'){{ $resetUrl }}@endsection

@section('footer_note')
  Jika Anda tidak meminta pengaturan ulang kata sandi, abaikan email ini karena kata sandi Anda tidak berubah.
@endsection
