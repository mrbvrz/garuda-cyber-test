<?php

namespace App\Mail;

use Illuminate\Contracts\Mail\Mailable;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class MailDispatcher
{
    /**
     * Dispatch a mailable without letting external mail sandbox errors abort user workflows.
     */
    public static function send(string $recipient, Mailable $mailable, string $context): bool
    {
        try {
            Mail::to($recipient)->send($mailable);

            return true;
        } catch (Throwable $exception) {
            Log::warning('Email delivery failed cleanly without blocking workflow.', [
                'context' => $context,
                'recipient' => $recipient,
                'mailer' => config('mail.default'),
                'error' => $exception->getMessage(),
            ]);

            return false;
        }
    }
}
