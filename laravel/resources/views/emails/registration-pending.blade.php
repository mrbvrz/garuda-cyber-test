@extends('emails.layouts.hsr', [
    'subjectLine' => 'Pendaftaran Berhasil - Menunggu Persetujuan Admin',
    'badgeText' => 'Menunggu Persetujuan Admin',
    'badgeBg' => '#FEF7EC',
    'badgeColor' => '#C47214',
    'badgeBorder' => '#F3DFC1',
])

@section('heading')
  Pendaftaran Anda berhasil diterima
@endsection

@section('content')
  <p style="margin:0 0 14px 0;">
    Halo <strong>{{ $user->name }}</strong>,
  </p>
  <p style="margin:0 0 14px 0;">
    Terima kasih telah mendaftarkan akun penulis di <strong>HSRTECH Blog</strong>. Data pendaftaran Anda sudah tersimpan dengan status <strong>Menunggu Persetujuan Administrator</strong>.
  </p>
  <p style="margin:0;">
    Admin akan meninjau permohonan Anda terlebih dahulu. Setelah disetujui, kami akan mengirim email pemberitahuan agar Anda dapat langsung masuk ke akun Anda.
  </p>
@endsection

@section('meta_box')
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-family:'Uncut Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;color:#4D4640;">
    <tr>
      <td style="padding:3px 0;color:#786F66;width:140px;">Nama lengkap</td>
      <td style="padding:3px 0;color:#2C2825;font-weight:600;">{{ $user->name }}</td>
    </tr>
    <tr>
      <td style="padding:3px 0;color:#786F66;">Email terdaftar</td>
      <td style="padding:3px 0;font-family:'Geist Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#2C2825;">{{ $user->email }}</td>
    </tr>
    <tr>
      <td style="padding:3px 0;color:#786F66;">Status saat ini</td>
      <td style="padding:3px 0;color:#C47214;font-weight:600;">Menunggu Persetujuan Administrator</td>
    </tr>
  </table>
@endsection

@section('footer_note')
  Anda belum dapat masuk sebelum administrator menyetujui pendaftaran akun ini.
@endsection
