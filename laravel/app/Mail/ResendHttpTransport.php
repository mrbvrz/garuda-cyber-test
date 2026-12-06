<?php

namespace App\Mail;

use Illuminate\Support\Facades\Http;
use Symfony\Component\Mailer\Envelope;
use Symfony\Component\Mailer\Exception\TransportException;
use Symfony\Component\Mailer\SentMessage;
use Symfony\Component\Mailer\Transport\AbstractTransport;
use Symfony\Component\Mime\Address;
use Symfony\Component\Mime\Email;
use Symfony\Component\Mime\Message;
use Symfony\Component\Mime\MessageConverter;

class ResendHttpTransport extends AbstractTransport
{
    public function __construct(
        private readonly string $apiKey,
    ) {
        parent::__construct();
    }

    /**
     * Send the email payload directly to the Resend HTTP API.
     */
    protected function doSend(SentMessage $message): void
    {
        if (trim($this->apiKey) === '') {
            throw new TransportException('Resend API key is not configured.');
        }

        $email = MessageConverter::toEmail($message->getOriginalMessage());
        $envelope = $message->getEnvelope();

        $headers = [];
        $headersToBypass = ['from', 'to', 'cc', 'bcc', 'reply-to', 'sender', 'subject', 'content-type'];
        foreach ($email->getHeaders()->all() as $name => $header) {
            if (! in_array($name, $headersToBypass, true)) {
                $headers[$header->getName()] = $header->getBodyAsString();
            }
        }

        $attachments = [];
        foreach ($email->getAttachments() as $attachment) {
            $attachmentHeaders = $attachment->getPreparedHeaders();
            $contentType = $attachmentHeaders->get('Content-Type')->getBody();
            $disposition = $attachmentHeaders->getHeaderBody('Content-Disposition');
            $filename = $attachment->getFilename()
                ?: $attachmentHeaders->getHeaderParameter('Content-Disposition', 'filename')
                ?: 'attachment';

            $content = $contentType === 'text/calendar'
                ? $attachment->getBody()
                : str_replace("\r\n", '', $attachment->bodyToString());

            $item = [
                'content_type' => $contentType,
                'content' => $content,
                'filename' => $filename,
            ];

            if ($disposition === 'inline') {
                $item['content_id'] = $attachment->hasContentId() ? $attachment->getContentId() : $filename;
            }

            $attachments[] = $item;
        }

        $payload = array_filter([
            'from' => $envelope->getSender()->toString(),
            'to' => $this->stringifyAddresses($this->getRecipients($email, $envelope)),
            'cc' => $this->stringifyAddresses($email->getCc()),
            'bcc' => $this->stringifyAddresses($email->getBcc()),
            'reply_to' => $this->stringifyAddresses($email->getReplyTo()),
            'headers' => $headers !== [] ? $headers : null,
            'subject' => $email->getSubject(),
            'html' => $email->getHtmlBody(),
            'text' => $email->getTextBody(),
            'attachments' => $attachments !== [] ? $attachments : null,
        ], static fn (mixed $value): bool => $value !== null && $value !== []);

        $response = Http::withToken($this->apiKey)
            ->acceptJson()
            ->timeout(10)
            ->post('https://api.resend.com/emails', $payload);

        if (! $response->successful()) {
            $reason = (string) ($response->json('message') ?: $response->body() ?: ('HTTP '.$response->status()));

            throw new TransportException(sprintf('Request to Resend API failed. Reason: %s.', $reason), $response->status());
        }

        $messageId = (string) ($response->json('id') ?? '');
        if ($messageId !== '') {
            $message->setMessageId($messageId);
            if ($message->getOriginalMessage() instanceof Message) {
                $message->getOriginalMessage()->getHeaders()->addTextHeader('X-Resend-Email-ID', $messageId);
            }
        }
    }

    /**
     * @return list<Address>
     */
    private function getRecipients(Email $email, Envelope $envelope): array
    {
        $ccAndBcc = array_merge($email->getCc(), $email->getBcc());

        return array_values(array_filter(
            $envelope->getRecipients(),
            static fn (Address $address): bool => ! in_array($address, $ccAndBcc, true),
        ));
    }

    public function __toString(): string
    {
        return 'resend';
    }
}
