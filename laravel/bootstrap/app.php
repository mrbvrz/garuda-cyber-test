<?php

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: function (): void {
            Route::get('/', fn (): JsonResponse => response()->json([
                'app' => config('app.name'),
                'status' => 'ok',
            ]));
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->redirectGuestsTo(
            fn (Request $request): ?string => ($request->is('api/*') || $request->expectsJson())
                ? null
                : (Route::has('login') ? route('login') : null),
        );
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $isApiRequest = static fn (Request $request): bool => $request->is('api/*') || $request->expectsJson();

        $exceptions->shouldRenderJsonWhen(
            fn (Request $request): bool => $isApiRequest($request),
        );

        $exceptions->render(function (Throwable $e, Request $request) use ($isApiRequest): ?JsonResponse {
            if (! $isApiRequest($request)) {
                return null;
            }

            $payload = match (true) {
                $e instanceof AuthenticationException => [
                    'status' => 401,
                    'title' => 'Sesi Tidak Valid',
                    'detail' => 'Silakan masuk terlebih dahulu untuk mengakses layanan redaksi.',
                    'extra' => [],
                ],
                $e instanceof AuthorizationException, $e instanceof AccessDeniedHttpException => [
                    'status' => 403,
                    'title' => 'Akses Ditolak',
                    'detail' => 'Anda tidak memiliki izin untuk melakukan aksi ini.',
                    'extra' => [],
                ],
                $e instanceof NotFoundHttpException, $e instanceof ModelNotFoundException => [
                    'status' => 404,
                    'title' => 'Data Tidak Ditemukan',
                    'detail' => 'Sumber daya atau artikel yang Anda minta tidak tersedia.',
                    'extra' => [],
                ],
                $e instanceof ValidationException => [
                    'status' => 422,
                    'title' => 'Validasi Gagal',
                    'detail' => 'Periksa kembali isian formulir yang ditandai sebelum melanjutkan.',
                    'extra' => ['errors' => $e->errors()],
                ],
                $e instanceof ThrottleRequestsException => [
                    'status' => 429,
                    'title' => 'Terlalu Banyak Permintaan',
                    'detail' => $e->getMessage() !== '' ? $e->getMessage() : 'Tunggu beberapa saat sebelum mencoba lagi.',
                    'extra' => [],
                ],
                $e instanceof HttpExceptionInterface => [
                    'status' => $e->getStatusCode(),
                    'title' => 'Permintaan Tidak Dapat Diproses',
                    'detail' => 'Permintaan tidak dapat diproses. Periksa kembali data yang dikirim.',
                    'extra' => [],
                ],
                // Jangan pernah kirim pesan exception mentah ke client: bisa memuat SQL atau detail internal.
                default => [
                    'status' => 500,
                    'title' => 'Gangguan Server',
                    'detail' => 'Terjadi kesalahan pada server. Silakan coba beberapa saat lagi.',
                    'extra' => [],
                ],
            };

            $instance = '/'.ltrim($request->path(), '/');

            $headers = ['Content-Type' => 'application/problem+json'];
            if ($e instanceof ThrottleRequestsException) {
                foreach ($e->getHeaders() as $name => $value) {
                    $headers[$name] = $value;
                }
                $headers['Retry-After'] ??= '60';
            }

            return response()->json(
                array_merge([
                    'type' => 'about:blank',
                    'title' => $payload['title'],
                    'status' => $payload['status'],
                    'detail' => $payload['detail'],
                    'instance' => $instance,
                ], $payload['extra']),
                $payload['status'],
                $headers,
            );
        });
    })->create();
