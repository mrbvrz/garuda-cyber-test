<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UploadController extends Controller
{
    /**
     * Store an uploaded image on the public disk and return its URL.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'type' => ['nullable', 'string', Rule::in(['post', 'artikel', 'avatar'])],
            'post_id' => ['nullable', 'uuid'],
        ], [
            'file.required' => 'Berkas gambar wajib diunggah.',
            'file.file' => 'Berkas gambar tidak valid.',
            'file.mimes' => 'Format gambar harus JPG, PNG, atau WebP.',
            'file.max' => 'Ukuran gambar maksimal 5 MB.',
            'type.in' => 'Tipe direktori unggahan tidak valid.',
            'post_id.uuid' => 'Format UUID artikel unggahan tidak valid.',
        ]);

        $uploadedFile = $request->file('file');
        $uploadType = $validated['type'] ?? 'artikel';
        $extension = $uploadedFile->guessExtension()
            ?: strtolower($uploadedFile->getClientOriginalExtension() ?: 'webp');
        if ($extension === 'jpeg') {
            $extension = 'jpg';
        }

        if ($uploadType === 'avatar') {
            $userId = $request->user()?->id ?? 0;
            $realPath = $uploadedFile->getRealPath();
            $fileHash = is_string($realPath) ? hash_file('sha256', $realPath) : false;
            $hash12 = is_string($fileHash) && $fileHash !== ''
                ? substr($fileHash, 0, 12)
                : substr(bin2hex(random_bytes(6)), 0, 12);

            $filename = sprintf('avatar-%d-%s.%s', $userId, $hash12, $extension);
            $path = $uploadedFile->storeAs('uploads/avatar', $filename, 'public');
        } else {
            $postUuid = ! empty($validated['post_id'])
                ? (string) $validated['post_id']
                : (string) Str::uuid();
            $filename = sprintf('%s.%s', (string) Str::uuid(), $extension);
            $path = $uploadedFile->storeAs('uploads/artikel/'.$postUuid, $filename, 'public');
        }

        return response()->json([
            'url' => Storage::disk('public')->url($path),
        ], 201);
    }
}
