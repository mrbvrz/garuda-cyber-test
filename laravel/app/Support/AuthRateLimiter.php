<?php

namespace App\Support;

use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Multi-key rate limiter for unauthenticated auth endpoints.
 *
 * Three buckets per endpoint: a strict identity key, a medium source+identity
 * key, and a loose source key. Login only counts failed attempts and resets
 * the identity buckets on success; register and password reset count every hit.
 */
class AuthRateLimiter
{
    private const LOGIN_WINDOW = 900; // 15 menit

    private const HOUR = 3600;

    private const DAY = 86400;

    public function assertLoginAllowed(Request $request, string $email): void
    {
        $identity = $this->normalizeEmail($email);
        $ip = $this->ipKey($request);

        $this->assertBelowLimit([
            ["login:email:{$identity}", 5, self::LOGIN_WINDOW],
            ["login:ip-email:{$ip}|{$identity}", 5, self::LOGIN_WINDOW],
            ["login:ip:{$ip}", 40, self::LOGIN_WINDOW],
        ]);
    }

    public function recordLoginFailure(Request $request, string $email): void
    {
        $identity = $this->normalizeEmail($email);
        $ip = $this->ipKey($request);

        RateLimiter::hit("login:email:{$identity}", self::LOGIN_WINDOW);
        RateLimiter::hit("login:ip-email:{$ip}|{$identity}", self::LOGIN_WINDOW);
        RateLimiter::hit("login:ip:{$ip}", self::LOGIN_WINDOW);
    }

    public function clearLoginFailures(Request $request, string $email): void
    {
        $identity = $this->normalizeEmail($email);
        $ip = $this->ipKey($request);

        RateLimiter::clear("login:email:{$identity}");
        RateLimiter::clear("login:ip-email:{$ip}|{$identity}");
        // Bucket IP global sengaja tidak direset agar penyebaran percobaan lintas akun tetap dibatasi.
    }

    public function hitRegistration(Request $request, string $email): void
    {
        $identity = $this->normalizeEmail($email);
        $ip = $this->ipKey($request);
        $device = $this->deviceKey($request);

        $this->assertAndHit([
            ["register:email:{$identity}", 3, self::HOUR],
            ["register:ip-device:{$ip}|{$device}", 5, self::HOUR],
            ["register:ip:{$ip}", 20, self::HOUR],
        ]);
    }

    public function hitPasswordReset(Request $request, string $email): void
    {
        $identity = $this->normalizeEmail($email);
        $ip = $this->ipKey($request);

        $this->assertAndHit([
            ["forgot:email-hour:{$identity}", 3, self::HOUR],
            ["forgot:email-day:{$identity}", 5, self::DAY],
            ["forgot:ip-email:{$ip}|{$identity}", 3, self::HOUR],
            ["forgot:ip:{$ip}", 15, self::HOUR],
        ]);
    }

    /**
     * Lowercase, strip the +tag subaddress, and collapse Gmail dot aliases.
     * Example: A.B+1@googlemail.com -> ab@gmail.com
     */
    public function normalizeEmail(string $email): string
    {
        $email = mb_strtolower(trim($email));
        $at = strrpos($email, '@');

        if ($at === false) {
            return $email;
        }

        $local = substr($email, 0, $at);
        $domain = substr($email, $at + 1);
        $local = explode('+', $local, 2)[0];

        if (in_array($domain, ['gmail.com', 'googlemail.com'], true)) {
            $local = str_replace('.', '', $local);
            $domain = 'gmail.com';
        }

        return $local.'@'.$domain;
    }

    /**
     * @param  list<array{0: string, 1: int, 2: int}>  $buckets
     */
    private function assertBelowLimit(array $buckets): void
    {
        foreach ($buckets as [$key, $maxAttempts, $decaySeconds]) {
            if (RateLimiter::tooManyAttempts($key, $maxAttempts)) {
                $this->throwThrottled($key, $maxAttempts, $decaySeconds);
            }
        }
    }

    /**
     * @param  list<array{0: string, 1: int, 2: int}>  $buckets
     */
    private function assertAndHit(array $buckets): void
    {
        $this->assertBelowLimit($buckets);

        foreach ($buckets as [$key, , $decaySeconds]) {
            RateLimiter::hit($key, $decaySeconds);
        }
    }

    private function throwThrottled(string $key, int $maxAttempts, int $decaySeconds): never
    {
        $retryAfter = RateLimiter::availableIn($key);
        $retryAfter = $retryAfter > 0 ? $retryAfter : $decaySeconds;

        throw new ThrottleRequestsException(
            "Terlalu banyak percobaan. Coba lagi dalam {$retryAfter} detik.",
            null,
            [
                'Retry-After' => (string) $retryAfter,
                'X-RateLimit-Limit' => (string) $maxAttempts,
                'X-RateLimit-Remaining' => '0',
            ],
        );
    }

    private function ipKey(Request $request): string
    {
        $ip = $request->ip() ?? '0.0.0.0';

        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6)) {
            $packed = inet_pton($ip);

            if ($packed !== false) {
                // /64 subnet: nol-kan 64 bit host terakhir.
                return inet_ntop(substr($packed, 0, 8).str_repeat("\0", 8)) ?: $ip;
            }
        }

        return $ip;
    }

    private function deviceKey(Request $request): string
    {
        $device = $request->header('X-Device-Id');
        $device = is_string($device) ? trim($device) : '';

        return $device !== '' ? mb_substr($device, 0, 128) : 'unknown';
    }
}
